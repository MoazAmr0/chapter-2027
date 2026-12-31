import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { computeSkySnapshot2025, horizontalToSkyVector } from '../utils/skyMap2025';

export interface DeepSpaceCanvasHandle {
  /** التقاط لقطة عالية الجودة (PNG) تجمع فضاء WebGL الحي مع النصوص الختامية والأمنية */
  captureMemoryPng: (options: {
    wishText: string;
    coupleTitle: string;
    dateRange: string;
    quoteLine: string;
  }) => Promise<boolean>;
}

interface DeepSpaceCanvasProps {
  /** شدة ظهور الفضاء العميق (0 = سماء القصر، 1 = فضاء عميق بالكامل) */
  spaceReveal: number;
  /** شدة توهج "نجم الأمنية" عند ذوبان الفانوس في العمق */
  wishStarIntensity: number;
  /** إيقاف الحركة في حال تفضيل المستخدم تقليل الحركة */
  reducedMotion: boolean;
  /** لحظة بدء رحلة الصعود (performance.now()) لمزامنة المراحل الأربع بدقة عالية */
  ascentStartMs: number;
}

// متغيرات حسابية مُعاد استخدامها خارج حلقة الرسم لتفادي استهلاك الذاكرة (Zero GC)
const _vec3 = new THREE.Vector3();
const _target = new THREE.Vector3();
const _ringNormalWorld = new THREE.Vector3();
const _sunDir = new THREE.Vector3(0.84, 0.28, 0.46).normalize();

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/* ===========================
 * دوال ضوضاء متكررة بلا فواصل (Seamless Periodic Noise)
 * لتوليد خامات كواكب وتضاريس وسحب حقيقية عالية الدقة
 * =========================== */
function hash2Periodic(ix: number, iy: number, px: number, seed: number): number {
  const x = ((ix % px) + px) % px;
  let h = (x * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function periodicNoise(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2Periodic(ix, iy, px, seed);
  const n10 = hash2Periodic(ix + 1, iy, px, seed);
  const n01 = hash2Periodic(ix, iy + 1, px, seed);
  const n11 = hash2Periodic(ix + 1, iy + 1, px, seed);

  return n00 + (n10 - n00) * sx + (n01 - n00) * sy + (n00 - n10 - n01 + n11) * sx * sy;
}

function periodicFbm(
  u: number,
  v: number,
  basePx: number,
  basePy: number,
  octaves: number,
  seed: number
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = basePx;
  let py = basePy;
  for (let i = 0; i < octaves; i++) {
    sum += amp * periodicNoise(u, v, px, py, seed + i * 31);
    norm += amp;
    px *= 2;
    py *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * توليد خامة كوكب غازي شبيه بزحل / Interstellar مع خريطة Normal دقيقة
 * تتضمن أحزمة غازية مضطربة، دوامات سحب، وعاصفة بيضاوية ناعمة.
 */
function createGasGiantMaps(renderer: THREE.WebGLRenderer): {
  albedo: THREE.CanvasTexture;
  normal: THREE.DataTexture;
} {
  const w = 768;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const heightField = new Float32Array(w * h);

  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;

    // ألوان أحزمة واقعية هادئة (عاجي، رملي شامبين، أزرق رمادي عميق، وأمبر باهت)
    const stops: [number, number, number, number][] = [
      [0.0, 26, 36, 56],
      [0.12, 54, 66, 86],
      [0.24, 128, 122, 114],
      [0.34, 178, 162, 138],
      [0.43, 142, 126, 108],
      [0.51, 206, 190, 162],
      [0.59, 152, 134, 112],
      [0.68, 108, 110, 116],
      [0.78, 162, 148, 126],
      [0.88, 70, 78, 96],
      [1.0, 24, 34, 52],
    ];

    const sampleBeltColor = (t: number): [number, number, number] => {
      const ct = clamp01(t);
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i];
        const b = stops[i + 1];
        if (ct >= a[0] && ct <= b[0]) {
          const k = (ct - a[0]) / (b[0] - a[0]);
          return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
        }
      }
      const last = stops[stops.length - 1];
      return [last[1], last[2], last[3]];
    };

    for (let y = 0; y < h; y++) {
      const v = y / (h - 1);
      const polarFade = Math.sin(v * Math.PI);
      for (let x = 0; x < w; x++) {
        const u = x / w;

        // تشويه مجالي لتيارات الغاز (Domain-warped zonal flow)
        const warpLarge = periodicFbm(u, v, 4, 4, 3, 17) - 0.5;
        const warpFine = periodicFbm(u + warpLarge * 0.08, v, 10, 14, 3, 53) - 0.5;
        const eddy =
          Math.sin((v * 26 + warpLarge * 1.9 + warpFine * 0.45) * Math.PI) * 0.016;

        const shiftedV = v + warpLarge * 0.045 * polarFade + warpFine * 0.014 * polarFade + eddy;
        const [br, bg, bb] = sampleBeltColor(shiftedV);

        // أشرطة دقيقة للغاية داخل كل حزام
        const microStreak =
          periodicFbm(u + warpLarge * 0.14, shiftedV * 1.4, 8, 36, 3, 91) * 0.24 - 0.12;

        // عاصفة بيضاوية ناعمة تشبه عواصف الكواكب العملاقة
        let du = u - 0.34;
        if (du > 0.5) du -= 1;
        if (du < -0.5) du += 1;
        const dv = (v - 0.58) * 3.1;
        const stormDist = Math.sqrt((du * 9.5) * (du * 9.5) + (dv * 9.5) * (dv * 9.5));
        const stormMask = 1 - smoothstep(0.0, 1.0, stormDist);
        const stormSwirl = Math.sin(stormDist * 14 - Math.atan2(dv, du) * 2) * 0.5 + 0.5;

        const shade = 1 + microStreak * (0.65 + 0.35 * polarFade);
        let r = br * shade;
        let g = bg * shade;
        let b = bb * shade;

        if (stormMask > 0.001) {
          const sr = lerp(188, 224, stormSwirl);
          const sg = lerp(152, 198, stormSwirl);
          const sb = lerp(118, 162, stormSwirl);
          r = lerp(r, sr, stormMask * 0.52);
          g = lerp(g, sg, stormMask * 0.52);
          b = lerp(b, sb, stormMask * 0.52);
        }

        // تعتيم خفيف عند القطبين
        const poleDark = 0.72 + 0.28 * Math.pow(polarFade, 0.55);
        r *= poleDark;
        g *= poleDark;
        b *= poleDark;

        const idx = (y * w + x) * 4;
        data[idx] = clamp01(r / 255) * 255;
        data[idx + 1] = clamp01(g / 255) * 255;
        data[idx + 2] = clamp01(b / 255) * 255;
        data[idx + 3] = 255;

        heightField[y * w + x] =
          0.5 + microStreak * 1.4 + warpFine * 0.65 + stormMask * (0.35 + stormSwirl * 0.25);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // بناء خريطة Normal خطية (NoColorSpace) لإبراز عمق السحب عند خط الظل
  const normalData = new Uint8Array(w * h * 4);
  const strength = 2.2;
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const dx = (heightField[y * w + xp] - heightField[y * w + xm]) * strength;
      const dy = (heightField[yp * w + x] - heightField[ym * w + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * w + x) * 4;
      normalData[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;
    }
  }
  const normal = new THREE.DataTexture(normalData, w, h, THREE.RGBAFormat);
  normal.colorSpace = THREE.NoColorSpace;
  normal.wrapS = THREE.RepeatWrapping;
  normal.needsUpdate = true;

  return { albedo, normal };
}

/**
 * توليد خامة وخريطة Normal لكوكب/قمر صخري بعيد بفوهات وحواف جبلية واقعية
 */
function createRockyMoonMaps(
  renderer: THREE.WebGLRenderer,
  tint: 'bronze' | 'ice'
): {
  albedo: THREE.CanvasTexture;
  normal: THREE.DataTexture;
} {
  const w = tint === 'bronze' ? 512 : 256;
  const h = tint === 'bronze' ? 256 : 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const heightField = new Float32Array(w * h);

  // توليد الفوهات مسبقاً (موزعة عشوائياً لكن حتمية)
  const craterCount = tint === 'bronze' ? 52 : 26;
  const craters: { u: number; v: number; r: number; d: number }[] = [];
  for (let i = 0; i < craterCount; i++) {
    const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
    const s3 = Math.sin(i * 419.2 + 71.9) * 43758.5453;
    const f1 = s1 - Math.floor(s1);
    const f2 = s2 - Math.floor(s2);
    const f3 = s3 - Math.floor(s3);
    craters.push({
      u: f1,
      v: 0.14 + f2 * 0.72,
      r: 0.018 + Math.pow(f3, 2.2) * 0.075,
      d: 0.28 + f3 * 0.35,
    });
  }

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const latScale = Math.max(0.32, Math.sin(v * Math.PI));
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const base = periodicFbm(u, v, 6, 4, 4, tint === 'bronze' ? 7 : 41);
      const ridge = 1 - Math.abs(periodicFbm(u, v, 12, 8, 3, tint === 'bronze' ? 19 : 73) * 2 - 1);
      let elev = base * 0.72 + ridge * 0.28;

      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c];
        let du = u - cr.u;
        if (du > 0.5) du -= 1;
        if (du < -0.5) du += 1;
        du *= latScale * 2;
        const dv = v - cr.v;
        const dist = Math.sqrt(du * du + dv * dv) / cr.r;
        if (dist < 1.35) {
          if (dist < 0.85) {
            const bowl = Math.cos((dist / 0.85) * Math.PI * 0.5);
            elev -= bowl * bowl * cr.d * 0.34;
          }
          const rim = Math.exp(-Math.pow((dist - 0.94) / 0.18, 2));
          elev += rim * cr.d * 0.18;
        }
      }
      heightField[y * w + x] = clamp01(elev);
    }
  }

  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const e = heightField[y * w + x];
        const detail = periodicFbm(x / w, y / h, 24, 12, 2, 107) * 0.14 - 0.07;
        const vNorm = clamp01(e + detail);

        let r: number;
        let g: number;
        let b: number;
        if (tint === 'bronze') {
          // بازلت داكن وصخور برونزية/رمادية دافئة
          r = lerp(42, 152, vNorm);
          g = lerp(38, 134, vNorm);
          b = lerp(36, 114, vNorm);
        } else {
          // كوكب جليدي شاحب بأخاديد زرقاء ثلجية
          const streak = smoothstep(0.55, 0.88, Math.abs(Math.sin((e * 18 + x / w * 8) * Math.PI)));
          r = lerp(52, 168, vNorm) + streak * 24;
          g = lerp(68, 194, vNorm) + streak * 28;
          b = lerp(88, 218, vNorm) + streak * 30;
        }
        const idx = (y * w + x) * 4;
        data[idx] = clamp01(r / 255) * 255;
        data[idx + 1] = clamp01(g / 255) * 255;
        data[idx + 2] = clamp01(b / 255) * 255;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // خريطة Normal دقيقة لتضاريس حادة تحت إضاءة الشمس الجانبية
  const normalData = new Uint8Array(w * h * 4);
  const strength = tint === 'bronze' ? 5.2 : 3.4;
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const dx = (heightField[y * w + xp] - heightField[y * w + xm]) * strength;
      const dy = (heightField[yp * w + x] - heightField[ym * w + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * w + x) * 4;
      normalData[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;
    }
  }
  const normal = new THREE.DataTexture(normalData, w, h, THREE.RGBAFormat);
  normal.colorSpace = THREE.NoColorSpace;
  normal.wrapS = THREE.RepeatWrapping;
  normal.needsUpdate = true;

  return { albedo, normal };
}

/**
 * محرك الفضاء العميق الواقعي (Hubble / James Webb / Interstellar aesthetic)
 * مبني بالكامل عبر Three.js + GLSL Shaders وخامات إجرائية عالية التفصيل:
 * - شريط مجرة درب التبانة وسُدُم كونية FBM بالتشويه المجالي (Domain Warping)
 * - 3 طبقات عمق Parallax لآلاف النجوم الحادة كالإبر بألوان طيفية حقيقية
 * - مجرات حلزونية/إهليلجية بعيدة جداً في العمق
 * - كوكب عملاق بحلقات شفافة تستقبل ظل الكوكب الحقيقي (Ray-Sphere Shadow)
 * - كواكب صخرية وجليدية بخرائط Normal وتضاريس حادة وإضاءة Fresnel جانبية
 */
export const DeepSpaceCanvas = forwardRef<DeepSpaceCanvasHandle, DeepSpaceCanvasProps>(
  function DeepSpaceCanvas({ spaceReveal, wishStarIntensity, reducedMotion, ascentStartMs }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const spaceRevealRef = useRef(spaceReveal);
    const wishStarRef = useRef(wishStarIntensity);
    const reducedRef = useRef(reducedMotion);
    const ascentStartRef = useRef(ascentStartMs);
    const renderApiRef = useRef<{
      renderNow: () => HTMLCanvasElement | null;
    } | null>(null);

    useEffect(() => {
      spaceRevealRef.current = spaceReveal;
    }, [spaceReveal]);

    useEffect(() => {
      wishStarRef.current = wishStarIntensity;
    }, [wishStarIntensity]);

    useEffect(() => {
      reducedRef.current = reducedMotion;
    }, [reducedMotion]);

    useEffect(() => {
      ascentStartRef.current = ascentStartMs;
    }, [ascentStartMs]);

    useImperativeHandle(ref, () => ({
      async captureMemoryPng({ wishText, coupleTitle, dateRange, quoteLine }) {
        const api = renderApiRef.current;
        if (!api) return false;
        const glCanvas = api.renderNow();
        if (!glCanvas) return false;

        try {
          if (document.fonts?.ready) {
            await document.fonts.ready;
          }
          const outW = Math.min(2160, Math.max(1280, glCanvas.width));
          const outH = Math.round((glCanvas.height / glCanvas.width) * outW);
          const out = document.createElement('canvas');
          out.width = outW;
          out.height = outH;
          const ctx = out.getContext('2d');
          if (!ctx) return false;

          ctx.drawImage(glCanvas, 0, 0, outW, outH);

          // تظليل سينمائي خفيف جداً لحماية وضوح النصوص الذهبية
          const vig = ctx.createRadialGradient(
            outW * 0.5,
            outH * 0.5,
            outW * 0.1,
            outW * 0.5,
            outH * 0.5,
            Math.max(outW, outH) * 0.68
          );
          vig.addColorStop(0, 'rgba(4, 6, 13, 0.24)');
          vig.addColorStop(1, 'rgba(2, 3, 8, 0.66)');
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, outW, outH);

          const scale = outW / 1280;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const starY = outH * 0.34;
          const starGrad = ctx.createRadialGradient(
            outW * 0.5,
            starY,
            0,
            outW * 0.5,
            starY,
            34 * scale
          );
          starGrad.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
          starGrad.addColorStop(0.35, 'rgba(223, 199, 154, 0.42)');
          starGrad.addColorStop(1, 'rgba(198, 166, 107, 0)');
          ctx.fillStyle = starGrad;
          ctx.beginPath();
          ctx.arc(outW * 0.5, starY, 34 * scale, 0, Math.PI * 2);
          ctx.fill();

          ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
          ctx.shadowBlur = 22 * scale;
          ctx.fillStyle = '#F5E4BE';
          ctx.font = `700 ${Math.round(52 * scale)}px "Amiri", Georgia, serif`;
          ctx.fillText(coupleTitle, outW * 0.5, outH * 0.45);

          ctx.shadowBlur = 0;
          const lineW = 140 * scale;
          const lineGrad = ctx.createLinearGradient(
            outW * 0.5 - lineW,
            outH * 0.5,
            outW * 0.5 + lineW,
            outH * 0.5
          );
          lineGrad.addColorStop(0, 'rgba(198,166,107,0)');
          lineGrad.addColorStop(0.5, 'rgba(223,199,154,0.85)');
          lineGrad.addColorStop(1, 'rgba(198,166,107,0)');
          ctx.strokeStyle = lineGrad;
          ctx.lineWidth = Math.max(1.5, 1.8 * scale);
          ctx.beginPath();
          ctx.moveTo(outW * 0.5 - lineW, outH * 0.51);
          ctx.lineTo(outW * 0.5 + lineW, outH * 0.51);
          ctx.stroke();

          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = 14 * scale;
          ctx.fillStyle = '#DFC79A';
          ctx.font = `600 ${Math.round(24 * scale)}px "Tajawal", system-ui, sans-serif`;
          ctx.fillText(dateRange, outW * 0.5, outH * 0.56);

          ctx.direction = 'rtl';
          ctx.fillStyle = '#F1E9DA';
          ctx.font = `400 ${Math.round(32 * scale)}px "Amiri", Georgia, serif`;
          ctx.fillText(quoteLine, outW * 0.5, outH * 0.64);

          if (wishText.trim()) {
            ctx.fillStyle = 'rgba(245, 232, 200, 0.88)';
            ctx.font = `400 ${Math.round(24 * scale)}px "Amiri", Georgia, serif`;
            const maxLineWidth = outW * 0.72;
            const words = `«${wishText.trim()}»`.split(' ');
            const lines: string[] = [];
            let current = '';
            for (const w of words) {
              const test = current ? `${current} ${w}` : w;
              if (ctx.measureText(test).width > maxLineWidth && current) {
                lines.push(current);
                current = w;
              } else {
                current = test;
              }
            }
            if (current) lines.push(current);
            lines.slice(0, 3).forEach((ln, idx) => {
              ctx.fillText(ln, outW * 0.5, outH * 0.74 + idx * (34 * scale));
            });
          }

          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(198, 166, 107, 0.28)';
          ctx.lineWidth = Math.max(1, 1.5 * scale);
          const inset = 28 * scale;
          ctx.strokeRect(inset, inset, outW - inset * 2, outH - inset * 2);

          const dataUrl = out.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = dataUrl;
          link.download = 'Hodoa-Moaz-2027.png';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          return true;
        } catch {
          return false;
        }
      },
    }));

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      const isSoftwareGl = detectSoftwareGl();
      const width = window.innerWidth;
      const height = window.innerHeight;
      const isMobile = width < 768;
      const isTablet = width >= 768 && width < 1180;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.setClearColor(0x010207, 1);
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.pointerEvents = 'none';
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(54, width / height, 0.2, 1200);
      camera.position.set(0, 0, 28);

      const disposables: { dispose: () => void }[] = [];

      /* =======================================================
       * 0. طبقات رحلة الصعود السينمائية (المرحلة 1 و2 و3):
       * - طائرات ليلية بعيدة بإضاءة ملاحة حقيقية (Strobe أبيض + أحمر/أخضر)
       * - سحب FBM ليلية ثلاثية الأبعاد يخترقها الفانوس
       * - قوس أفق الأرض وغلافه الجوي الأزرق المتلاشي للأسفل
       * ======================================================= */
      interface AirplaneRig {
        group: THREE.Group;
        strobeMat: THREE.ShaderMaterial;
        trailMat: THREE.ShaderMaterial;
        startX: number;
        endX: number;
        baseY: number;
        baseZ: number;
        dir: number;
      }

      const createAirplaneRig = (
        startX: number,
        endX: number,
        baseY: number,
        baseZ: number
      ): AirplaneRig => {
        const group = new THREE.Group();
        const dir = endX > startX ? 1 : -1;

        // أثر بخار ناعم جداً خلف الطائرة (Contrail)
        const trailGeo = new THREE.PlaneGeometry(34, 1.3);
        const trailMat = new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uAlpha: { value: 0 },
            uDir: { value: dir },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uAlpha;
            uniform float uDir;
            varying vec2 vUv;
            void main() {
              float along = uDir > 0.0 ? vUv.x : (1.0 - vUv.x);
              float fade = smoothstep(0.0, 0.96, along) * (1.0 - smoothstep(0.96, 1.0, along));
              float dy = abs(vUv.y - 0.5) * 2.0;
              float band = exp(-dy * dy * 7.0);
              gl_FragColor = vec4(vec3(0.68, 0.76, 0.88), fade * band * 0.14 * uAlpha);
            }
          `,
        });
        const trailMesh = new THREE.Mesh(trailGeo, trailMat);
        trailMesh.position.x = -dir * 17;
        group.add(trailMesh);

        // أضواء الملاحة الدقيقة (أحمر + أخضر + ومض Strobe أبيض متكرر)
        const navPos = new Float32Array([
          0, -0.25, 0.2,
          0, 0.25, 0.2,
          dir * 0.35, 0, 0.25,
        ]);
        const navCol = new Float32Array([
          1.0, 0.18, 0.16,
          0.22, 0.96, 0.44,
          1.0, 0.98, 0.94,
        ]);
        const navKind = new Float32Array([0, 0, 1]);
        const navGeo = new THREE.BufferGeometry();
        navGeo.setAttribute('position', new THREE.BufferAttribute(navPos, 3));
        navGeo.setAttribute('aColor', new THREE.BufferAttribute(navCol, 3));
        navGeo.setAttribute('aKind', new THREE.BufferAttribute(navKind, 1));
        const strobeMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uAlpha: { value: 0 },
            uPixelRatio: { value: renderer.getPixelRatio() },
          },
          vertexShader: `
            attribute vec3 aColor;
            attribute float aKind;
            uniform float uTime;
            uniform float uPixelRatio;
            varying vec3 vColor;
            varying float vPulse;
            void main() {
              vColor = aColor;
              if (aKind > 0.5) {
                float cycle = fract(uTime * 0.78);
                float f1 = smoothstep(0.0, 0.03, cycle) * (1.0 - smoothstep(0.05, 0.09, cycle));
                float f2 = smoothstep(0.14, 0.17, cycle) * (1.0 - smoothstep(0.19, 0.23, cycle));
                vPulse = max(f1, f2) * 1.45;
                gl_PointSize = (6.5 + vPulse * 7.5) * uPixelRatio;
              } else {
                vPulse = 0.72 + 0.18 * sin(uTime * 2.2);
                gl_PointSize = 4.6 * uPixelRatio;
              }
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uAlpha;
            varying vec3 vColor;
            varying float vPulse;
            void main() {
              vec2 uv = gl_PointCoord - 0.5;
              float d = length(uv) * 2.0;
              if (d > 1.0) discard;
              float g = exp(-d * d * 7.5);
              gl_FragColor = vec4(vColor, g * vPulse * uAlpha);
            }
          `,
        });
        const navPts = new THREE.Points(navGeo, strobeMat);
        group.add(navPts);
        group.position.set(startX, baseY, baseZ);
        group.visible = false;
        scene.add(group);
        disposables.push(trailGeo, trailMat, navGeo, strobeMat);
        return { group, strobeMat, trailMat, startX, endX, baseY, baseZ, dir };
      };

      const airplanes: AirplaneRig[] = [
        createAirplaneRig(isMobile ? -42 : -95, isMobile ? 28 : 62, 16, -108),
        createAirplaneRig(isMobile ? 48 : 108, isMobile ? -18 : -44, -8, -138),
      ];

      // طبقات السحاب الليلية ثلاثية الأبعاد (Volumetric-style FBM Cloud Layers)
      interface CloudLayer {
        mesh: THREE.Mesh;
        mat: THREE.ShaderMaterial;
        baseZ: number;
        seedOffset: number;
      }

      const createCloudLayer = (baseZ: number, seedOffset: number, scaleX: number, scaleY: number): CloudLayer => {
        const cGeo = new THREE.PlaneGeometry(scaleX, scaleY, 1, 1);
        const cMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uAlpha: { value: 0 },
            uSeed: { value: seedOffset },
            uLanternGlow: { value: 0 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform float uAlpha;
            uniform float uSeed;
            uniform float uLanternGlow;
            varying vec2 vUv;

            float chash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float cnoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(chash(i), chash(i + vec2(1.0, 0.0)), f.x),
                mix(chash(i + vec2(0.0, 1.0)), chash(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }
            float cfbm(vec2 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * cnoise(p);
                p = p * 2.05 + vec2(7.3, 4.1);
                a *= 0.5;
              }
              return v;
            }
            void main() {
              vec2 centered = vUv - 0.5;
              float radial = 1.0 - smoothstep(0.18, 0.58, length(centered));
              vec2 uv = vUv * vec2(3.8, 2.4) + vec2(uSeed + uTime * 0.04, uSeed * 0.5);
              float n1 = cfbm(uv);
              float n2 = cfbm(uv * 2.1 + vec2(n1 * 0.85, -n1 * 0.6));
              float cloud = smoothstep(0.32, 0.82, n1 * 0.6 + n2 * 0.48) * radial;

              // إضاءة باردة خافتة من القمر + وهج ذهبي دافئ عابر من الفانوس الصاعد
              vec3 darkCloud = vec3(0.035, 0.052, 0.095);
              vec3 moonEdge = vec3(0.24, 0.34, 0.52);
              vec3 lanternTint = vec3(0.85, 0.62, 0.32);

              float centerDist = exp(-dot(centered * 3.0, centered * 3.0));
              vec3 col = mix(darkCloud, moonEdge, smoothstep(0.35, 0.9, n2) * 0.62);
              col += lanternTint * centerDist * uLanternGlow * 0.58;

              gl_FragColor = vec4(col, cloud * uAlpha);
            }
          `,
        });
        const mesh = new THREE.Mesh(cGeo, cMat);
        mesh.position.set(0, -18, baseZ);
        mesh.visible = false;
        scene.add(mesh);
        disposables.push(cGeo, cMat);
        return { mesh, mat: cMat, baseZ, seedOffset };
      };

      const cloudLayers: CloudLayer[] = [
        createCloudLayer(-18, 1.3, 190, 115),
        createCloudLayer(-34, 5.7, 230, 130),
        createCloudLayer(-52, 11.2, 270, 150),
      ];

      // قوس أفق الأرض وغلافها الجوي الأزرق (Subtle Earth Horizon Rim)
      const earthGeo = new THREE.SphereGeometry(285, 64, 48);
      const earthMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uAlpha: { value: 0 },
        },
        vertexShader: `
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uAlpha;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          varying vec2 vUv;

          float ehash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          void main() {
            vec3 N = normalize(vWorldNormal);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float rim = pow(1.0 - max(0.0, dot(N, V)), 4.6);
            float topMask = smoothstep(-0.1, 0.55, N.y);

            // سطح الأرض الليلي الداكن + ومضات مدن خافتة دافئة + حافة زرقاء سماوية (Rayleigh scatter)
            vec2 grid = floor(vUv * vec2(140.0, 90.0));
            float city = smoothstep(0.955, 0.996, ehash(grid)) * (1.0 - rim) * smoothstep(0.05, 0.4, N.y);
            vec3 nightLand = vec3(0.008, 0.014, 0.032) + vec3(0.92, 0.72, 0.42) * city * 0.45;
            vec3 limbBlue = mix(vec3(0.14, 0.42, 0.88), vec3(0.55, 0.84, 1.0), pow(rim, 1.6));

            vec3 col = nightLand + limbBlue * rim * (0.45 + topMask * 0.95);
            gl_FragColor = vec4(col, uAlpha);
          }
        `,
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMat);
      earthMesh.position.set(0, -305, -230);
      earthMesh.visible = false;
      scene.add(earthMesh);
      disposables.push(earthGeo, earthMat);

      // هالة زرقاء خارجية ناعمة فوق قوس أفق الأرض
      const earthHaloGeo = new THREE.SphereGeometry(294, 48, 32);
      const earthHaloMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uAlpha: { value: 0 },
        },
        vertexShader: `
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uAlpha;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          void main() {
            vec3 N = normalize(vWorldNormal);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float rim = pow(clamp(0.58 - dot(N, V), 0.0, 1.0), 4.0);
            float upper = smoothstep(-0.08, 0.55, -N.y);
            vec3 col = mix(vec3(0.12, 0.36, 0.82), vec3(0.45, 0.78, 1.0), rim);
            gl_FragColor = vec4(col, rim * upper * 0.85 * uAlpha);
          }
        `,
      });
      const earthHaloMesh = new THREE.Mesh(earthHaloGeo, earthHaloMat);
      earthHaloMesh.position.copy(earthMesh.position);
      earthHaloMesh.visible = false;
      scene.add(earthHaloMesh);
      disposables.push(earthHaloGeo, earthHaloMat);

      /* =======================================================
       * 1. قبة درب التبانة والسُدُم الكونية بتشويه مجالي (Domain-Warped FBM)
       * ======================================================= */
      const nebulaGeo = new THREE.SphereGeometry(560, 48, 36);
      const nebulaMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.35 },
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          varying vec3 vDir;

          float hash31(vec3 p) {
            p = fract(p * 0.1031);
            p += dot(p, p.yzx + 33.33);
            return fract((p.x + p.y) * p.z);
          }

          float vnoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float n000 = hash31(i);
            float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
            float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
            float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
            float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
            float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
            float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
            float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
            return mix(
              mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
              mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
              f.z
            );
          }

          float fbm5(vec3 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 5; i++) {
              v += a * vnoise(p);
              p = p * 2.04 + vec3(13.7, 5.3, 9.1);
              a *= 0.5;
            }
            return v;
          }

          void main() {
            vec3 d = normalize(vDir);
            // إمالة شريط مجرة درب التبانة بشكل طبيعي عبر السماء
            vec3 g = vec3(
              d.x * 0.85 - d.y * 0.52,
              d.x * 0.52 + d.y * 0.85,
              d.z
            );

            // شريط مجري ناعم + انتفاخ خافت حول نواة المجرة
            float band = exp(-pow(g.y * 3.4, 2.0));
            float coreBulge = exp(-pow(g.y * 2.4, 2.0)) * exp(-pow((g.x + 0.14) * 2.2, 2.0)) * smoothstep(-0.8, 0.4, -g.z);

            // تشويه مجالي لإنتاج خيوط سديمية حقيقية شبيهة بصور تلسكوب هابل وجيمس ويب
            vec3 drift = vec3(uTime * 0.0018, -uTime * 0.0012, 0.0);
            float w1 = fbm5(g * 2.4 + drift);
            vec3 warped = g * 3.8 + vec3(w1 * 1.45, w1 * 0.85, -w1 * 1.1);
            float wisps = fbm5(warped - drift * 0.7);
            float fineFilaments = fbm5(warped * 2.1 + vec3(3.1, 7.4, 2.2));

            // ممرات الغبار الكوني الداكنة التي تشق شريط درب التبانة
            float riftMask = smoothstep(0.42, 0.74, wisps * 0.65 + fineFilaments * 0.42);
            float centralRift = exp(-pow((g.y + (w1 - 0.5) * 0.22) * 8.2, 2.0)) * riftMask;

            vec3 voidCol = vec3(0.006, 0.010, 0.024);
            vec3 deepNavy = vec3(0.028, 0.058, 0.135);
            vec3 faintViolet = vec3(0.095, 0.052, 0.165);
            vec3 dustyTeal = vec3(0.026, 0.112, 0.138);
            vec3 goldCoreDust = vec3(0.24, 0.175, 0.105);
            vec3 milkyGlow = vec3(0.11, 0.135, 0.185);

            vec3 col = voidCol;
            col += deepNavy * (0.28 + band * 0.92) * (0.35 + w1 * 0.75);
            col += milkyGlow * band * smoothstep(0.32, 0.86, wisps) * 0.62;
            col += faintViolet * smoothstep(0.48, 0.88, wisps * 0.72 + fineFilaments * 0.35) * (0.24 + band * 0.85) * 0.58;
            col += dustyTeal * smoothstep(0.54, 0.90, fineFilaments) * (0.22 + band * 0.62) * 0.46;
            col += goldCoreDust * (coreBulge * 0.9 + band * smoothstep(0.50, 0.88, w1 * 0.7 + wisps * 0.3) * 0.45);

            // تطبيق ممرات الغبار الداكنة لإعطاء عمق فلكي حقيقي
            col *= (1.0 - centralRift * 0.58);
            col *= (1.0 - band * smoothstep(0.56, 0.86, fineFilaments) * 0.24);

            gl_FragColor = vec4(col, uOpacity);
          }
        `,
      });
      const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMat);
      scene.add(nebulaMesh);
      disposables.push(nebulaGeo, nebulaMat);

      /* =======================================================
       * 2. مجرات حلزونية وإهليلجية بعيدة جداً (JWST Deep Field hint)
       * ======================================================= */
      const createGalaxySprite = (
        pos: THREE.Vector3,
        scale: number,
        tiltZ: number,
        squashY: number,
        coreHex: string,
        armHex: string,
        baseAlpha: number
      ) => {
        const gGeo = new THREE.PlaneGeometry(1, 1);
        const gMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uCoreColor: { value: new THREE.Color(coreHex) },
            uArmColor: { value: new THREE.Color(armHex) },
            uOpacity: { value: 0 },
            uBaseAlpha: { value: baseAlpha },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv - 0.5;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform vec3 uCoreColor;
            uniform vec3 uArmColor;
            uniform float uOpacity;
            uniform float uBaseAlpha;
            varying vec2 vUv;

            void main() {
              vec2 p = vUv * 2.0;
              float r = length(p);
              if (r > 1.0) discard;
              float a = atan(p.y, p.x);

              // ذراعان حلزونيتان ناعمتان تتلاشيان للخارج
              float spiral = 0.5 + 0.5 * sin(a * 2.0 - log(max(0.06, r)) * 5.2);
              float disk = exp(-r * r * 5.2) * (0.35 + 0.65 * pow(spiral, 1.6));
              float core = exp(-r * r * 36.0);
              float edge = 1.0 - smoothstep(0.65, 1.0, r);

              vec3 col = mix(uArmColor, uCoreColor, smoothstep(0.08, 0.72, core + disk * 0.45));
              float alpha = (core * 0.92 + disk * 0.55) * edge * uBaseAlpha * uOpacity;
              gl_FragColor = vec4(col, alpha);
            }
          `,
        });
        const mesh = new THREE.Mesh(gGeo, gMat);
        mesh.position.copy(pos);
        mesh.scale.set(scale, scale * squashY, 1);
        mesh.rotation.z = tiltZ;
        mesh.lookAt(0, 0, 28);
        mesh.rotateZ(tiltZ);
        scene.add(mesh);
        disposables.push(gGeo, gMat);
        return gMat;
      };

      const galaxyMats = [
        createGalaxySprite(new THREE.Vector3(-148, 86, -380), 46, 0.62, 0.42, '#FFEAD0', '#7E9AD6', 0.34),
        createGalaxySprite(new THREE.Vector3(172, -62, -410), 34, -0.45, 0.55, '#F5DEC0', '#A48ECF', 0.28),
        createGalaxySprite(new THREE.Vector3(44, 128, -420), 26, 0.18, 0.38, '#FFF0D8', '#89B8CC', 0.25),
        createGalaxySprite(new THREE.Vector3(-210, -92, -390), 28, 1.05, 0.46, '#FFE3BE', '#8EA5D4', 0.22),
        createGalaxySprite(new THREE.Vector3(24, -124, -400), 22, -0.82, 0.62, '#F7E7CE', '#9498C8', 0.22),
      ];

      /* =======================================================
       * 3. حقل النجوم متعدد الطبقات (Multi-layer Parallax Pinpoints)
       * أغلبها إبر ضوئية حادة جداً، وقليل منها أكبر بوهج Gaussian دقيق
       * ======================================================= */
      const spectralPalette = [
        new THREE.Color('#B7D5FF'), // O/B أزرق ثلجي
        new THREE.Color('#DCEBFF'), // A أبيض مزرق
        new THREE.Color('#FFFFFF'), // F أبيض نقي
        new THREE.Color('#FFF4DF'), // G أبيض عاجي دافئ
        new THREE.Color('#FFDEA0'), // K أصفر دافئ
        new THREE.Color('#FFB980'), // M برتقالي خافت
      ];

      const pickStarColor = () => {
        const c = Math.random();
        return c < 0.18
          ? spectralPalette[0]
          : c < 0.42
            ? spectralPalette[1]
            : c < 0.68
              ? spectralPalette[2]
              : c < 0.84
                ? spectralPalette[3]
                : c < 0.94
                  ? spectralPalette[4]
                  : spectralPalette[5];
      };

      const buildStarLayer = (opts: {
        count: number;
        rMin: number;
        rMax: number;
        bandRatio: number;
        minSize: number;
        maxSize: number;
        heroChance: number;
        heroSizeMin: number;
        heroSizeMax: number;
        brightnessMin: number;
        brightnessRange: number;
        spikeStrength: number;
      }) => {
        const pos = new Float32Array(opts.count * 3);
        const col = new Float32Array(opts.count * 3);
        const size = new Float32Array(opts.count);
        const phase = new Float32Array(opts.count);
        const speed = new Float32Array(opts.count);
        const isHeroArr = new Float32Array(opts.count);

        for (let i = 0; i < opts.count; i++) {
          const inBand = i < opts.count * opts.bandRatio;
          const r = opts.rMin + Math.random() * (opts.rMax - opts.rMin);
          const theta = Math.random() * Math.PI * 2;
          const phi = inBand
            ? Math.PI * 0.5 + (Math.random() - 0.5) * (0.18 + Math.random() * 0.24)
            : Math.acos(2 * Math.random() - 1);

          let x = r * Math.sin(phi) * Math.cos(theta);
          let y = r * Math.cos(phi);
          let z = r * Math.sin(phi) * Math.sin(theta);

          if (inBand) {
            const tx = x * 0.85 + y * 0.52;
            const ty = -x * 0.52 + y * 0.85;
            x = tx;
            y = ty;
          }

          pos[i * 3] = x;
          pos[i * 3 + 1] = y;
          pos[i * 3 + 2] = z;

          const baseCol = pickStarColor();
          const hero = Math.random() < opts.heroChance;
          const b = hero
            ? 0.95 + Math.random() * 0.25
            : opts.brightnessMin + Math.pow(Math.random(), 2.6) * opts.brightnessRange;

          col[i * 3] = baseCol.r * b;
          col[i * 3 + 1] = baseCol.g * b;
          col[i * 3 + 2] = baseCol.b * b;

          isHeroArr[i] = hero ? 1 : 0;
          size[i] = hero
            ? opts.heroSizeMin + Math.random() * (opts.heroSizeMax - opts.heroSizeMin)
            : opts.minSize + Math.pow(Math.random(), 3.8) * (opts.maxSize - opts.minSize);

          phase[i] = Math.random() * Math.PI * 2;
          speed[i] = 0.28 + Math.random() * 0.68; // وميض هادئ وبطيء جداً
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
        geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
        geo.setAttribute('aHero', new THREE.BufferAttribute(isHeroArr, 1));

        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: renderer.getPixelRatio() },
            uOpacity: { value: 0.7 },
            uSpikeStrength: { value: opts.spikeStrength },
          },
          vertexShader: `
            attribute vec3 aColor;
            attribute float aSize;
            attribute float aPhase;
            attribute float aSpeed;
            attribute float aHero;
            uniform float uTime;
            uniform float uPixelRatio;
            varying vec3 vColor;
            varying float vTwinkle;
            varying float vHero;

            void main() {
              vColor = aColor;
              vHero = aHero;
              float tw1 = sin(uTime * aSpeed + aPhase);
              float tw2 = sin(uTime * aSpeed * 0.43 + aPhase * 1.7);
              vTwinkle = 0.80 + 0.20 * (tw1 * 0.65 + tw2 * 0.35);

              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              float distScale = clamp(190.0 / max(26.0, -mv.z), 0.55, 2.2);
              gl_PointSize = max(1.0, aSize * uPixelRatio * distScale * (0.94 + vTwinkle * 0.08));
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            uniform float uOpacity;
            uniform float uSpikeStrength;
            varying vec3 vColor;
            varying float vTwinkle;
            varying float vHero;

            void main() {
              vec2 uv = gl_PointCoord - 0.5;
              float d = length(uv) * 2.0;
              if (d > 1.0) discard;

              // نقاط دقيقة حادة كالإبر، ووهج Gaussian ناعم للنجوم القليلة الأكبر فقط
              float coreSharp = exp(-d * d * mix(16.0, 26.0, vHero));
              float haloSoft = exp(-d * d * 3.8) * mix(0.14, 0.48, vHero);

              // أشعة انكسار رفيعة جداً تشبه تصوير James Webb للنجوم اللامعة فقط
              float spX = exp(-abs(uv.y) * 68.0) * exp(-abs(uv.x) * 4.4);
              float spY = exp(-abs(uv.x) * 68.0) * exp(-abs(uv.y) * 4.4);
              float spikes = (spX + spY) * uSpikeStrength * vHero;

              float alpha = (coreSharp + haloSoft + spikes) * vTwinkle * uOpacity;
              vec3 outCol = vColor * (1.0 + coreSharp * 0.75);
              gl_FragColor = vec4(outCol, alpha);
            }
          `,
        });

        const points = new THREE.Points(geo, mat);
        disposables.push(geo, mat);
        return { points, mat };
      };

      // الطبقة البعيدة: آلاف النجوم الدقيقة جداً الثابتة تقريباً (بدون أشعة انكسار لتفادي الزحمة)
      const farStars = buildStarLayer({
        count: isMobile ? 3000 : isTablet ? 5200 : 7800,
        rMin: 240,
        rMax: 490,
        bandRatio: 0.42,
        minSize: 0.9,
        maxSize: 2.3,
        heroChance: 0.012,
        heroSizeMin: 3.4,
        heroSizeMax: 5.2,
        brightnessMin: 0.36,
        brightnessRange: 0.58,
        spikeStrength: 0.0,
      });
      scene.add(farStars.points);

      // الطبقة الوسطى: عمق درب التبانة وملمس الكوكبات
      const midStars = buildStarLayer({
        count: isMobile ? 1100 : isTablet ? 1900 : 2800,
        rMin: 115,
        rMax: 245,
        bandRatio: 0.36,
        minSize: 1.0,
        maxSize: 2.6,
        heroChance: 0.022,
        heroSizeMin: 4.0,
        heroSizeMax: 6.2,
        brightnessMin: 0.45,
        brightnessRange: 0.62,
        spikeStrength: 0.0,
      });
      scene.add(midStars.points);

      // الطبقة القريبة (Parallax أسرع قليلاً لإحساس العمق اللانهائي)
      const nearStars = buildStarLayer({
        count: isMobile ? 220 : isTablet ? 360 : 540,
        rMin: 44,
        rMax: 120,
        bandRatio: 0.18,
        minSize: 1.1,
        maxSize: 2.6,
        heroChance: 0.03,
        heroSizeMin: 4.4,
        heroSizeMax: 6.8,
        brightnessMin: 0.55,
        brightnessRange: 0.55,
        spikeStrength: 0.0,
      });
      scene.add(nearStars.points);

      /* =======================================================
       * 3B. أكبر 14 نجماً فقط بتأثير انكسار سداسي رفيع (James Webb Diffraction Spikes)
       * موزّعة طبيعياً في أطراف السماء بعيداً عن منطقة النص الرئيسية بالمنتصف
       * ======================================================= */
      const jwstSpecs: [number, number, number, string, number, number][] = [
        [-115, 72, -210, '#DDEEFF', 34, 0.2],
        [108, 92, -235, '#FFF2D6', 32, 1.1],
        [-74, -56, -185, '#B7D8FF', 30, 2.4],
        [124, -48, -220, '#FFE3B0', 28, 3.2],
        [-162, 18, -270, '#FFFFFF', 26, 4.1],
        [152, 24, -260, '#C8E2FF', 30, 0.8],
        [-34, 108, -240, '#FFF6E5', 26, 1.9],
        [46, -86, -215, '#CFE5FF', 28, 2.8],
        [-138, -94, -265, '#FFD3A1', 26, 3.7],
        [168, 88, -295, '#FFFFFF', 25, 4.9],
        [-96, 124, -290, '#C4DCFF', 25, 5.4],
        [82, 118, -280, '#FFEBCC', 24, 0.5],
        [-186, -28, -290, '#E8F2FF', 24, 1.5],
        [68, -112, -265, '#FFE8C2', 26, 2.2],
      ];
      const jwstPos = new Float32Array(jwstSpecs.length * 3);
      const jwstCol = new Float32Array(jwstSpecs.length * 3);
      const jwstSize = new Float32Array(jwstSpecs.length);
      const jwstPhase = new Float32Array(jwstSpecs.length);
      const tmpStarCol = new THREE.Color();
      for (let i = 0; i < jwstSpecs.length; i++) {
        const [sx, sy, sz, hex, szVal, ph] = jwstSpecs[i];
        jwstPos[i * 3] = isMobile ? sx * 0.52 : sx;
        jwstPos[i * 3 + 1] = isMobile ? sy * 1.02 : sy;
        jwstPos[i * 3 + 2] = sz;
        tmpStarCol.set(hex);
        jwstCol[i * 3] = tmpStarCol.r;
        jwstCol[i * 3 + 1] = tmpStarCol.g;
        jwstCol[i * 3 + 2] = tmpStarCol.b;
        jwstSize[i] = isMobile ? szVal * 0.78 : szVal;
        jwstPhase[i] = ph;
      }
      const jwstGeo = new THREE.BufferGeometry();
      jwstGeo.setAttribute('position', new THREE.BufferAttribute(jwstPos, 3));
      jwstGeo.setAttribute('aColor', new THREE.BufferAttribute(jwstCol, 3));
      jwstGeo.setAttribute('aSize', new THREE.BufferAttribute(jwstSize, 1));
      jwstGeo.setAttribute('aPhase', new THREE.BufferAttribute(jwstPhase, 1));

      const jwstMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aPhase;
          uniform float uTime;
          uniform float uPixelRatio;
          varying vec3 vColor;
          varying float vTwinkle;
          void main() {
            vColor = aColor;
            vTwinkle = 0.86 + 0.14 * sin(uTime * 0.48 + aPhase);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * uPixelRatio * (0.94 + vTwinkle * 0.08);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vColor;
          varying float vTwinkle;

          float axisSpike(vec2 uv, float ang) {
            float c = cos(ang);
            float s = sin(ang);
            vec2 r = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
            return exp(-abs(r.y) * 92.0) * exp(-abs(r.x) * 3.4);
          }

          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv) * 2.0;
            if (d > 1.0) discard;

            float core = exp(-d * d * 42.0);
            float halo = exp(-d * d * 6.5) * 0.28;

            // 6 أشعة انكسار سداسية رفيعة جداً ومتلاشية (James Webb signature)
            float s0 = axisSpike(uv, 0.0);
            float s1 = axisSpike(uv, 1.0471975);
            float s2 = axisSpike(uv, 2.0943951);
            float spikes = (s0 + s1 + s2) * 0.46 * (1.0 - smoothstep(0.75, 1.0, d));

            vec3 outCol = mix(vColor, vec3(1.0, 0.99, 0.96), core * 0.85);
            float alpha = (core + halo + spikes) * vTwinkle * uOpacity;
            gl_FragColor = vec4(outCol, alpha);
          }
        `,
      });
      const jwstPoints = new THREE.Points(jwstGeo, jwstMat);
      scene.add(jwstPoints);
      disposables.push(jwstGeo, jwstMat);

      /* =======================================================
       * 4. غبار كوني ثلاثي الأبعاد ضعيف الشفافية جداً (Subtle Parallax Dust)
       * ======================================================= */
      const dustCount = isMobile ? 160 : isTablet ? 260 : 380;
      const dustPos = new Float32Array(dustCount * 3);
      const dustColors = new Float32Array(dustCount * 3);
      const dustSizes = new Float32Array(dustCount);
      const dustPalette = [
        new THREE.Color('#1B2F58'),
        new THREE.Color('#30204A'),
        new THREE.Color('#143B46'),
        new THREE.Color('#4B3820'),
      ];

      for (let i = 0; i < dustCount; i++) {
        const x = (Math.random() - 0.5) * 320;
        const y = (Math.random() - 0.5) * 140;
        const z = -26 - Math.random() * 280;
        dustPos[i * 3] = x * 0.85 + y * 0.52;
        dustPos[i * 3 + 1] = -x * 0.52 + y * 0.85;
        dustPos[i * 3 + 2] = z;

        const c = dustPalette[i % dustPalette.length];
        dustColors[i * 3] = c.r;
        dustColors[i * 3 + 1] = c.g;
        dustColors[i * 3 + 2] = c.b;
        dustSizes[i] = 32 + Math.random() * 54;
      }

      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));
      dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));

      const dustMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uPixelRatio: { value: renderer.getPixelRatio() },
          uOpacity: { value: 0.05 },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          uniform float uPixelRatio;
          varying vec3 vColor;
          void main() {
            vColor = aColor;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * uPixelRatio * (130.0 / max(28.0, -mv.z));
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vColor;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv) * 2.0;
            if (d > 1.0) discard;
            float wisp = exp(-d * d * 4.4);
            gl_FragColor = vec4(vColor, wisp * uOpacity);
          }
        `,
      });
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(dustPoints);
      disposables.push(dustGeo, dustMat);

      /* =======================================================
       * 4B. هالة الشفق الفضائي الشتوي الخافت (Subtle Aurora / Airglow Ribbon)
       * شريط ضبابي رقيق جداً يتمايل ببطء شديد في عمق المجرة دون التأثير على النصوص
       * ======================================================= */
      const auroraGeo = new THREE.PlaneGeometry(540, 96, 64, 16);
      const aPosAttr = auroraGeo.attributes.position;
      for (let i = 0; i < aPosAttr.count; i++) {
        const ax = aPosAttr.getX(i);
        const ay = aPosAttr.getY(i);
        const curveZ = -Math.pow(ax / 270, 2) * 85 + Math.sin(ax * 0.015) * 26;
        const curveY = ay + Math.cos(ax * 0.012) * 18;
        aPosAttr.setY(i, curveY);
        aPosAttr.setZ(i, curveZ);
      }
      auroraGeo.computeVertexNormals();

      const auroraMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            p.y += sin(p.x * 0.018 + uTime * 0.12) * 8.5 + cos(p.x * 0.031 - uTime * 0.08) * 3.8;
            p.z += cos(p.x * 0.014 + uTime * 0.09) * 9.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;

          void main() {
            float horiz = sin(vUv.x * 3.14159);
            float vert = sin(vUv.y * 3.14159);
            float wave1 = 0.5 + 0.5 * sin(vUv.x * 26.0 + uTime * 0.16 + sin(vUv.y * 6.0) * 1.4);
            float wave2 = 0.5 + 0.5 * sin(vUv.x * 52.0 - uTime * 0.11);
            float curtains = pow(wave1 * 0.65 + wave2 * 0.35, 2.2);

            float fadeBottom = smoothstep(0.0, 0.34, vUv.y);
            float fadeTop = 1.0 - smoothstep(0.55, 1.0, vUv.y);
            float envelope = pow(horiz, 1.6) * vert * fadeBottom * fadeTop;

            vec3 tealCol = vec3(0.11, 0.44, 0.48);
            vec3 violetCol = vec3(0.32, 0.21, 0.46);
            vec3 champagneCol = vec3(0.52, 0.41, 0.24);

            float colorMix = 0.5 + 0.5 * sin(vUv.x * 5.2 + uTime * 0.07);
            vec3 col = mix(tealCol, violetCol, smoothstep(0.18, 0.82, colorMix));
            col = mix(col, champagneCol, smoothstep(0.58, 0.96, vUv.y) * 0.38);

            float alpha = envelope * (0.28 + curtains * 0.72) * 0.16 * uOpacity;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
      auroraMesh.position.set(0, isMobile ? 64 : 52, -355);
      auroraMesh.rotation.z = -0.18;
      auroraMesh.rotation.x = 0.22;
      scene.add(auroraMesh);
      disposables.push(auroraGeo, auroraMat);

      /* =======================================================
       * 4C. غبار وبلورات ثلج فضائي قريبة (Cosmic Ice Dust — Foreground Parallax)
       * جزيئات دقيقة شفافة تسبح ببطء شديد قرب الكاميرا وتعكس الضوء الذهبي والأزرق
       * ======================================================= */
      const iceDustCount = isMobile ? 120 : isTablet ? 190 : 280;
      const icePos = new Float32Array(iceDustCount * 3);
      const iceCol = new Float32Array(iceDustCount * 3);
      const iceSize = new Float32Array(iceDustCount);
      const icePhase = new Float32Array(iceDustCount);
      const iceDrift = new Float32Array(iceDustCount * 3);
      const iceTintGold = new THREE.Color('#F0D8A8');
      const iceTintBlue = new THREE.Color('#C4E4FF');
      const iceTintWhite = new THREE.Color('#F4F8FF');

      for (let i = 0; i < iceDustCount; i++) {
        icePos[i * 3] = (Math.random() - 0.5) * (isMobile ? 48 : 88);
        icePos[i * 3 + 1] = (Math.random() - 0.5) * 46;
        icePos[i * 3 + 2] = -42 + Math.random() * 64;

        const pick = Math.random();
        const c = pick < 0.36 ? iceTintGold : pick < 0.72 ? iceTintBlue : iceTintWhite;
        iceCol[i * 3] = c.r;
        iceCol[i * 3 + 1] = c.g;
        iceCol[i * 3 + 2] = c.b;

        iceSize[i] = 1.6 + Math.pow(Math.random(), 2.4) * 3.8;
        icePhase[i] = Math.random() * Math.PI * 2;
        iceDrift[i * 3] = (Math.random() - 0.5) * 0.42;
        iceDrift[i * 3 + 1] = -0.14 - Math.random() * 0.24;
        iceDrift[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
      }

      const iceDustGeo = new THREE.BufferGeometry();
      iceDustGeo.setAttribute('position', new THREE.BufferAttribute(icePos, 3));
      iceDustGeo.setAttribute('aColor', new THREE.BufferAttribute(iceCol, 3));
      iceDustGeo.setAttribute('aSize', new THREE.BufferAttribute(iceSize, 1));
      iceDustGeo.setAttribute('aPhase', new THREE.BufferAttribute(icePhase, 1));

      const iceDustMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aPhase;
          uniform float uTime;
          uniform float uPixelRatio;
          varying vec3 vColor;
          varying float vGlint;
          void main() {
            vColor = aColor;
            float g = 0.5 + 0.5 * sin(uTime * 0.95 + aPhase);
            vGlint = 0.22 + 0.78 * pow(g, 2.6);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float distScale = clamp(42.0 / max(10.0, -mv.z), 0.5, 2.2);
            gl_PointSize = max(1.0, aSize * uPixelRatio * distScale);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vColor;
          varying float vGlint;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv) * 2.0;
            if (d > 1.0) discard;
            float crystal = exp(-d * d * 9.5);
            float halo = exp(-d * d * 2.8) * 0.34;
            gl_FragColor = vec4(vColor, (crystal + halo) * vGlint * 0.36 * uOpacity);
          }
        `,
      });
      const iceDustPoints = new THREE.Points(iceDustGeo, iceDustMat);
      scene.add(iceDustPoints);
      disposables.push(iceDustGeo, iceDustMat);

      /* =======================================================
       * 4D. الشُهب الخاطفة النادرة (Rare Shooting Stars: 6–12 seconds)
       * خيط ضوئي رفيع وسريع يعبر السماء في الخلفية البعيدة بذيل متوهج يتلاشى في < 1 ثانية
       * ======================================================= */
      interface MeteorSlot {
        mesh: THREE.Mesh;
        mat: THREE.ShaderMaterial;
        active: boolean;
        age: number;
        duration: number;
        start: THREE.Vector3;
        vel: THREE.Vector3;
        length: number;
      }

      const createMeteorSlot = (): MeteorSlot => {
        const mGeo = new THREE.PlaneGeometry(1, 1);
        const mMat = new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uAlpha: { value: 0 },
            uHeadColor: { value: new THREE.Color('#FFF8E7') },
            uTailColor: { value: new THREE.Color('#8AC6F2') },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uAlpha;
            uniform vec3 uHeadColor;
            uniform vec3 uTailColor;
            varying vec2 vUv;
            void main() {
              // x = 1 عند رأس الشهاب، x = 0 عند نهاية الذيل
              float along = pow(clamp(vUv.x, 0.0, 1.0), 2.8);
              float dy = abs(vUv.y - 0.5) * 2.0;
              float thin = exp(-dy * dy * 18.0);
              float coreHead = exp(-pow((vUv.x - 0.94) * 16.0, 2.0)) * exp(-dy * dy * 9.0);
              vec3 col = mix(uTailColor, uHeadColor, smoothstep(0.28, 0.96, vUv.x));
              float alpha = (along * thin * 0.85 + coreHead * 1.15) * uAlpha;
              gl_FragColor = vec4(col, alpha);
            }
          `,
        });
        const mesh = new THREE.Mesh(mGeo, mMat);
        mesh.visible = false;
        scene.add(mesh);
        disposables.push(mGeo, mMat);
        return {
          mesh,
          mat: mMat,
          active: false,
          age: 0,
          duration: 0.72,
          start: new THREE.Vector3(),
          vel: new THREE.Vector3(),
          length: 42,
        };
      };

      const meteors: MeteorSlot[] = [createMeteorSlot(), createMeteorSlot()];
      let nextMeteorIn = 4.6; // ظهور لطيف أول بعد الدخول للفضاء ثم كل 6–12 ثانية
      const _mHead = new THREE.Vector3();
      const _mDir = new THREE.Vector3();
      const _mToCam = new THREE.Vector3();
      const _mUp = new THREE.Vector3();
      const _mBasis = new THREE.Matrix4();

      const spawnMeteor = () => {
        const slot = meteors.find((m) => !m.active);
        if (!slot) return;
        const fromLeft = Math.random() > 0.5;
        const spreadX = isMobile ? 65 : 155;
        const sx = (fromLeft ? -1 : 1) * (spreadX * (0.45 + Math.random() * 0.55));
        const sy = 38 + Math.random() * 72; // يمر في الأفق العلوي بعيداً عن المنتصف
        const sz = -175 - Math.random() * 110;
        const speed = 135 + Math.random() * 75;
        const vx = (fromLeft ? 1 : -1) * speed;
        const vy = -speed * (0.34 + Math.random() * 0.28);

        slot.start.set(sx, sy, sz);
        slot.vel.set(vx, vy, (Math.random() - 0.5) * 18);
        slot.duration = 0.55 + Math.random() * 0.34;
        slot.length = 34 + Math.random() * 26;
        slot.age = 0;
        slot.active = true;
        slot.mesh.visible = true;
      };

      /* =======================================================
       * 5. الكواكب الواقعية (Photorealistic Planets + Normal Maps + Ring Shadow)
       * ======================================================= */
      // 5A. خريطة النجوم والأبراج الحقيقية لليلة 15 يونيو 2025 في مصر (مثلث الصيف، الدب الأكبر، العقرب)
      const sky = computeSkySnapshot2025();
      const skySphereR = 355;
      const starCoordMap = new Map<string, [number, number, number]>();

      // إسقاط النجوم الحقيقية (Altitude/Azimuth) مع توسيع لطيف يحافظ على مواضعها النسبية ويبعدها عن زحمة المنتصف
      const realStarCount = sky.stars.length;
      const realStarPos = new Float32Array(realStarCount * 3);
      const realStarCol = new Float32Array(realStarCount * 3);
      const realStarSize = new Float32Array(realStarCount);
      const realStarColor = new THREE.Color();

      for (let i = 0; i < realStarCount; i++) {
        const s = sky.stars[i];
        // تدوير خفيف للسماء لتتوسطها الكوكبات الصيفية (العقرب بالجنوب الشرقي، الدب الأكبر بالشمال الغربي، مثلث الصيف بالشرق)
        const mappedAlt = s.altitudeDeg > 0 ? Math.min(72, s.altitudeDeg * 0.85 + 6) : s.altitudeDeg;
        const [sx, sy, sz] = horizontalToSkyVector(mappedAlt, s.azimuthDeg, skySphereR, 195, 22);
        // تكبير خفيف للتوزيع الأفقي على الموبايل لإظهار الأبراج في الأطراف بوضوح
        const px = isMobile ? sx * 0.44 : sx * 0.92;
        const py = Math.max(-145, Math.min(165, sy * (isMobile ? 1.08 : 0.92)));
        const pz = -Math.max(220, Math.abs(sz) * 0.92 + 120);
        starCoordMap.set(s.id, [px, py, pz]);
        realStarPos[i * 3] = px;
        realStarPos[i * 3 + 1] = py;
        realStarPos[i * 3 + 2] = pz;

        realStarColor.set(s.colorHex);
        realStarCol[i * 3] = realStarColor.r;
        realStarCol[i * 3 + 1] = realStarColor.g;
        realStarCol[i * 3 + 2] = realStarColor.b;
        // حجم متناسب مع القدر الظاهري الحقيقي (Magnitude)
        const magBoost = Math.max(0, 3.6 - s.magnitude);
        realStarSize[i] = (isMobile ? 5.2 : 6.8) + magBoost * (isMobile ? 2.4 : 3.2);
      }

      const realStarsGeo = new THREE.BufferGeometry();
      realStarsGeo.setAttribute('position', new THREE.BufferAttribute(realStarPos, 3));
      realStarsGeo.setAttribute('aColor', new THREE.BufferAttribute(realStarCol, 3));
      realStarsGeo.setAttribute('aSize', new THREE.BufferAttribute(realStarSize, 1));
      const realStarsMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uPixelRatio: { value: renderer.getPixelRatio() },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          uniform float uPixelRatio;
          varying vec3 vColor;
          void main() {
            vColor = aColor;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * uPixelRatio;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vColor;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv) * 2.0;
            if (d > 1.0) discard;
            float core = exp(-d * d * 24.0);
            float halo = exp(-d * d * 4.5) * 0.42;
            vec3 col = mix(vColor, vec3(1.0, 0.99, 0.96), core * 0.72);
            gl_FragColor = vec4(col, (core + halo) * uOpacity);
          }
        `,
      });
      const realStarsPoints = new THREE.Points(realStarsGeo, realStarsMat);
      scene.add(realStarsPoints);
      disposables.push(realStarsGeo, realStarsMat);

      // خطوط الأبراج الفلكية فائقة الرقة والخفوت (مثلث الصيف، الدب الأكبر، العقرب)
      const edgeVerts: number[] = [];
      for (let i = 0; i < sky.constellationEdges.length; i++) {
        const edge = sky.constellationEdges[i];
        const a = starCoordMap.get(edge.from);
        const b = starCoordMap.get(edge.to);
        if (a && b) {
          edgeVerts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
        }
      }
      const constGeo = new THREE.BufferGeometry();
      constGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));
      const constMat = new THREE.LineBasicMaterial({
        color: 0xdcc799,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const constLines = new THREE.LineSegments(constGeo, constMat);
      scene.add(constLines);
      disposables.push(constGeo, constMat);

      const createPlanetShaderMaterial = (opts: {
        albedo: THREE.Texture;
        normal: THREE.Texture;
        rimColor: THREE.Color;
        twilightColor: THREE.Color;
        ambient: number;
        normalStrength: number;
        sunDir?: THREE.Vector3;
        ringShadowCenter?: THREE.Vector3;
        ringNormal?: THREE.Vector3;
        ringInner?: number;
        ringOuter?: number;
      }) =>
        new THREE.ShaderMaterial({
          transparent: true,
          uniforms: {
            uMap: { value: opts.albedo },
            uNormalMap: { value: opts.normal },
            uSunDir: { value: opts.sunDir ?? _sunDir },
            uRimColor: { value: opts.rimColor },
            uTwilightColor: { value: opts.twilightColor },
            uAmbient: { value: opts.ambient },
            uNormalStrength: { value: opts.normalStrength },
            uOpacity: { value: 0 },
            uHasRingShadow: { value: opts.ringShadowCenter ? 1.0 : 0.0 },
            uRingCenter: { value: opts.ringShadowCenter ?? new THREE.Vector3() },
            uRingNormal: { value: opts.ringNormal ?? new THREE.Vector3(0, 1, 0) },
            uRingInner: { value: opts.ringInner ?? 1 },
            uRingOuter: { value: opts.ringOuter ?? 2 },
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 worldPos = modelMatrix * vec4(position, 1.0);
              vWorldPos = worldPos.xyz;
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
          `,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform sampler2D uNormalMap;
            uniform vec3 uSunDir;
            uniform vec3 uRimColor;
            uniform vec3 uTwilightColor;
            uniform float uAmbient;
            uniform float uNormalStrength;
            uniform float uOpacity;
            uniform float uHasRingShadow;
            uniform vec3 uRingCenter;
            uniform vec3 uRingNormal;
            uniform float uRingInner;
            uniform float uRingOuter;

            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;

            void main() {
              vec3 N = normalize(vWorldNormal);
              vec3 V = normalize(cameraPosition - vWorldPos);

              // بناء قاعدة مماسية تقريبية لتطبيق خريطة الـ Normal على سطح الكوكب الكروي
              vec3 upRef = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
              vec3 T = normalize(cross(upRef, N));
              vec3 B = normalize(cross(N, T));
              vec3 nTex = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
              vec3 perturbedN = normalize(N + (T * nTex.x + B * nTex.y) * uNormalStrength);

              float rawNdotL = dot(N, uSunDir);
              float reliefNdotL = dot(perturbedN, uSunDir);

              // ظل فاصل حاد وواقعي (Terminator) مع لمسة غسق دافئة خفيفة عند الحافة
              float diffuse = smoothstep(-0.04, 0.56, reliefNdotL);
              float softTerminator = smoothstep(-0.12, 0.16, rawNdotL) * (1.0 - smoothstep(0.08, 0.42, rawNdotL));

              // ظل الحلقات الساقط على سطح الكوكب الغازي
              float ringShadow = 1.0;
              if (uHasRingShadow > 0.5 && rawNdotL > -0.1) {
                float denom = dot(uSunDir, uRingNormal);
                if (abs(denom) > 0.001) {
                  float t = dot(uRingCenter - vWorldPos, uRingNormal) / denom;
                  if (t > 0.0) {
                    vec3 hit = vWorldPos + uSunDir * t - uRingCenter;
                    float dist = length(hit);
                    if (dist > uRingInner && dist < uRingOuter) {
                      float rn = (dist - uRingInner) / (uRingOuter - uRingInner);
                      float gap = 1.0 - (smoothstep(0.54, 0.57, rn) * (1.0 - smoothstep(0.61, 0.64, rn))) * 0.85;
                      float density = sin(rn * 3.14159) * (0.55 + 0.35 * sin(rn * 48.0)) * gap;
                      ringShadow = 1.0 - clamp(density * 0.78, 0.0, 0.72);
                    }
                  }
                }
              }

              vec3 tex = texture2D(uMap, vUv).rgb;
              vec3 lit = tex * (uAmbient + diffuse * 1.24 * ringShadow);
              lit += uTwilightColor * softTerminator * tex * 0.45 * ringShadow;

              // توهج جوي Fresnel حاد في الحافة المضاءة فقط (بدون حلقة مضيئة حول الظلام)
              float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.8);
              float sunSide = smoothstep(-0.22, 0.48, rawNdotL);
              lit += uRimColor * fresnel * sunSide * 0.92;

              gl_FragColor = vec4(lit, uOpacity);
            }
          `,
        });

      const createAtmosphereHalo = (radius: number, colorHex: string, intensity: number) => {
        const haloGeo = new THREE.SphereGeometry(radius, 48, 36);
        const haloMat = new THREE.ShaderMaterial({
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uSunDir: { value: _sunDir },
            uColor: { value: new THREE.Color(colorHex) },
            uIntensity: { value: intensity },
            uOpacity: { value: 0 },
          },
          vertexShader: `
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform vec3 uSunDir;
            uniform vec3 uColor;
            uniform float uIntensity;
            uniform float uOpacity;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vec3 N = normalize(vWorldNormal);
              vec3 V = normalize(cameraPosition - vWorldPos);
              float rim = pow(clamp(0.62 - dot(N, V), 0.0, 1.0), 4.2);
              float sunSide = smoothstep(-0.3, 0.65, dot(-N, uSunDir));
              gl_FragColor = vec4(uColor, rim * sunSide * uIntensity * uOpacity);
            }
          `,
        });
        const mesh = new THREE.Mesh(haloGeo, haloMat);
        disposables.push(haloGeo, haloMat);
        return { mesh, mat: haloMat };
      };

      // الكوكب العملاق ذو الحلقات الشفافة (بعيد ومهيب شبيه بزحل في فيلم Interstellar)
      const giantGroup = new THREE.Group();
      const giantRadius = 17.5;
      const ringInner = 23.0;
      const ringOuter = 40.5;
      const giantBaseX = isMobile ? 48 : 132;
      const giantBaseY = isMobile ? 86 : 70;
      const giantPos = new THREE.Vector3(giantBaseX, giantBaseY, isMobile ? -235 : -245);
      giantGroup.position.copy(giantPos);
      giantGroup.rotation.z = 0.36;
      giantGroup.rotation.x = 0.14;

      const giantMaps = createGasGiantMaps(renderer);
      const giantGeo = new THREE.SphereGeometry(giantRadius, 64, 48);
      const giantMat = createPlanetShaderMaterial({
        albedo: giantMaps.albedo,
        normal: giantMaps.normal,
        rimColor: new THREE.Color('#B8D4F4'),
        twilightColor: new THREE.Color('#C89862'),
        ambient: 0.008,
        normalStrength: 0.3,
        ringShadowCenter: giantGroup.position,
        ringNormal: _ringNormalWorld,
        ringInner,
        ringOuter,
      });
      const giantMesh = new THREE.Mesh(giantGeo, giantMat);
      giantGroup.add(giantMesh);

      const giantHalo = createAtmosphereHalo(giantRadius * 1.085, '#9DC4EE', 0.85);
      giantGroup.add(giantHalo.mesh);

      // حلقات كاسيني الشفافة بظل الكوكب الحقيقي عبر Ray-Sphere Intersection في GLSL
      const ringGeo = new THREE.RingGeometry(ringInner, ringOuter, 128, 2);
      const ringUv = ringGeo.attributes.uv;
      const ringPosAttr = ringGeo.attributes.position;
      for (let i = 0; i < ringUv.count; i++) {
        const vx = ringPosAttr.getX(i);
        const vy = ringPosAttr.getY(i);
        const rad = Math.sqrt(vx * vx + vy * vy);
        ringUv.setXY(i, (rad - ringInner) / (ringOuter - ringInner), 0.5);
      }

      const ringMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uSunDir: { value: _sunDir },
          uPlanetCenter: { value: giantGroup.position },
          uPlanetRadius: { value: giantRadius * 0.99 },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uPlanetCenter;
          uniform float uPlanetRadius;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vWorldPos;

          void main() {
            float t = vUv.x;
            float edge = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.92, 1.0, t));

            // أشرطة دقيقة للغاية وفجوة كاسيني وإنكي
            float fine1 = 0.5 + 0.5 * sin(t * 92.0);
            float fine2 = 0.5 + 0.5 * sin(t * 210.0 + 1.4);
            float broad = 0.48 + 0.34 * sin(t * 19.0 - 0.6) + 0.18 * cos(t * 37.0);
            float cassini = 1.0 - smoothstep(0.555, 0.572, t) * (1.0 - smoothstep(0.618, 0.635, t)) * 0.92;
            float encke = 1.0 - smoothstep(0.835, 0.844, t) * (1.0 - smoothstep(0.854, 0.862, t)) * 0.72;

            float density = edge * broad * (0.62 + fine1 * 0.24 + fine2 * 0.14) * cassini * encke;

            // حساب ظل الكوكب الحقيقي الساقط على الحلقات
            vec3 oc = vWorldPos - uPlanetCenter;
            float b = dot(oc, uSunDir);
            float c = dot(oc, oc) - uPlanetRadius * uPlanetRadius;
            float disc = b * b - c;
            float shadow = 1.0;
            if (b < 0.0 && disc > 0.0) {
              float penumbra = smoothstep(-0.35, 2.2, sqrt(disc));
              shadow = mix(1.0, 0.04, penumbra);
            }

            vec3 innerCol = vec3(0.76, 0.69, 0.58);
            vec3 midCol = vec3(0.88, 0.82, 0.72);
            vec3 outerCol = vec3(0.66, 0.68, 0.74);
            vec3 col = mix(innerCol, midCol, smoothstep(0.08, 0.52, t));
            col = mix(col, outerCol, smoothstep(0.64, 0.96, t));
            col *= (0.72 + fine1 * 0.28) * shadow;

            gl_FragColor = vec4(col, density * 0.68 * uOpacity);
          }
        `,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI * 0.44;
      giantGroup.add(ringMesh);
      scene.add(giantGroup);

      disposables.push(giantGeo, giantMat, giantMaps.albedo, giantMaps.normal, ringGeo, ringMat);

      // الكوكب الصخري: المريخ الحقيقي في سماء مصر ليلة 15/6/2025 (قريب من نجم قلب الأسد Regulus غرباً)
      const marsGroup = new THREE.Group();
      const marsBaseX = isMobile ? -38 : -118;
      const marsBaseY = isMobile ? -74 : -56;
      marsGroup.position.set(marsBaseX, marsBaseY, isMobile ? -192 : -198);

      const marsMaps = createRockyMoonMaps(renderer, 'bronze');
      const marsGeo = new THREE.SphereGeometry(7.2, 48, 36);
      const marsMat = createPlanetShaderMaterial({
        albedo: marsMaps.albedo,
        normal: marsMaps.normal,
        rimColor: new THREE.Color('#E3A676'),
        twilightColor: new THREE.Color('#A8633C'),
        ambient: 0.006,
        normalStrength: 0.72,
      });
      const marsMesh = new THREE.Mesh(marsGeo, marsMat);
      marsGroup.add(marsMesh);

      const marsHalo = createAtmosphereHalo(7.55, '#D88E5E', 0.3);
      marsGroup.add(marsHalo.mesh);
      scene.add(marsGroup);
      disposables.push(marsGeo, marsMat, marsMaps.albedo, marsMaps.normal);

      // القمر الحقيقي بطوره الفعلي ليلة 15/6/2025 (أحدب متناقص ~80.6% إضاءة من زاوية 232.3°)
      const phaseRad = ((sky.moon.moonPhaseAngleDeg ?? 232.3) * Math.PI) / 180;
      const moonPhaseSunDir = new THREE.Vector3(
        Math.sin(phaseRad),
        0.14,
        -Math.cos(phaseRad)
      ).normalize();

      const moonGroup = new THREE.Group();
      const moonBaseX = isMobile ? 42 : 122;
      const moonBaseY = isMobile ? -78 : -64;
      moonGroup.position.set(moonBaseX, moonBaseY, isMobile ? -206 : -214);

      const moonMaps = createRockyMoonMaps(renderer, 'ice');
      const moonGeo = new THREE.SphereGeometry(isMobile ? 6.2 : 7.4, 48, 36);
      const moonMat = createPlanetShaderMaterial({
        albedo: moonMaps.albedo,
        normal: moonMaps.normal,
        rimColor: new THREE.Color('#E4ECFA'),
        twilightColor: new THREE.Color('#B5BFD1'),
        ambient: 0.018,
        normalStrength: 0.68,
        sunDir: moonPhaseSunDir,
      });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonGroup.add(moonMesh);

      const moonHalo = createAtmosphereHalo(isMobile ? 6.65 : 7.9, '#D8E3F6', 0.24);
      moonGroup.add(moonHalo.mesh);
      scene.add(moonGroup);
      disposables.push(moonGeo, moonMat, moonMaps.albedo, moonMaps.normal);

      // كوكب بعيد في الأفق العلوي الأيسر (يمثل اتجاه المشتري/الزهرة في عمق السماء الشمالية-الغربية)
      const iceGroup = new THREE.Group();
      iceGroup.position.set(isMobile ? -48 : -154, isMobile ? 96 : 86, isMobile ? -315 : -320);
      const iceMaps = createRockyMoonMaps(renderer, 'ice');
      const iceGeo = new THREE.SphereGeometry(5.6, 36, 28);
      const iceMat = createPlanetShaderMaterial({
        albedo: iceMaps.albedo,
        normal: iceMaps.normal,
        rimColor: new THREE.Color('#9EE2F8'),
        twilightColor: new THREE.Color('#6EAEC9'),
        ambient: 0.008,
        normalStrength: 0.48,
      });
      const iceMesh = new THREE.Mesh(iceGeo, iceMat);
      iceGroup.add(iceMesh);
      const iceHalo = createAtmosphereHalo(6.15, '#92DCF5', 0.55);
      iceGroup.add(iceHalo.mesh);
      scene.add(iceGroup);
      disposables.push(iceGeo, iceMat, iceMaps.albedo, iceMaps.normal);

      /* =======================================================
       * 6. نجم الأمنية الذهبي (الموضع الذي يذوب فيه الفانوس في قلب المجرة)
       * ======================================================= */
      const wishStarGeo = new THREE.BufferGeometry();
      wishStarGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array([0, 4.5, -56]), 3)
      );
      const wishStarMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uPixelRatio: { value: renderer.getPixelRatio() },
          uIntensity: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: `
          uniform float uPixelRatio;
          uniform float uIntensity;
          uniform float uTime;
          void main() {
            float pulse = 0.94 + 0.06 * sin(uTime * 1.15);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = 96.0 * uPixelRatio * pulse * (0.35 + uIntensity * 0.65);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uIntensity;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv) * 2.0;
            if (d > 1.0) discard;
            float core = exp(-d * d * 36.0);
            float halo = exp(-d * d * 5.8) * 0.44;
            float spX = exp(-abs(uv.y) * 76.0) * exp(-abs(uv.x) * 3.6) * 0.36;
            float spY = exp(-abs(uv.x) * 76.0) * exp(-abs(uv.y) * 3.6) * 0.36;
            vec3 col = mix(vec3(0.95, 0.78, 0.48), vec3(1.0, 0.98, 0.92), core);
            float alpha = (core + halo + spX + spY) * uIntensity;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      const wishStarPoints = new THREE.Points(wishStarGeo, wishStarMat);
      scene.add(wishStarPoints);
      disposables.push(wishStarGeo, wishStarMat);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const updateRingWorldNormal = () => {
        ringMesh.updateWorldMatrix(true, false);
        _ringNormalWorld.set(0, 0, 1).applyMatrix3(
          new THREE.Matrix3().getNormalMatrix(ringMesh.matrixWorld)
        ).normalize();
      };
      updateRingWorldNormal();

      const renderFrame = () => {
        renderer.render(scene, camera);
      };

      renderApiRef.current = {
        renderNow: () => {
          renderFrame();
          return renderer.domElement;
        },
      };

      let frameId = 0;
      let disposed = false;
      let smoothReveal = spaceRevealRef.current;
      let smoothWish = wishStarRef.current;
      let elapsed = 0;
      let lastTs = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = (now?: number) => {
        if (disposed) return;
        const ts = now ?? performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;

        if (!document.hidden) {
          if (!reducedRef.current) {
            elapsed += dt;
          }

          // حساب زمن الرحلة السينمائية المتصلة (0 → 8.2s)
          const journeyT = reducedRef.current
            ? 10.0
            : Math.max(0, (performance.now() - ascentStartRef.current) / 1000);

          // المرحلة 1: طائرات ليلية بعيدة (0.0s – 2.9s)
          const planeIn = Math.min(1, journeyT * 1.4);
          const planeOut = 1 - THREE.MathUtils.smoothstep(journeyT, 2.2, 3.0);
          const planeAlpha = Math.max(0, planeIn * planeOut);
          for (let i = 0; i < airplanes.length; i++) {
            const p = airplanes[i];
            p.group.visible = planeAlpha > 0.01;
            if (p.group.visible) {
              const prog = Math.min(1, journeyT / 3.4);
              p.group.position.x = p.startX + (p.endX - p.startX) * prog;
              p.group.position.y = p.baseY + prog * 1.8 - journeyT * 0.6;
              p.strobeMat.uniforms.uTime.value = elapsed + i * 0.55;
              p.strobeMat.uniforms.uAlpha.value = planeAlpha;
              p.trailMat.uniforms.uAlpha.value = planeAlpha;
            }
          }

          // المرحلة 2: اختراق طبقات السحاب الليلي (2.0s – 4.8s)
          const cloudIn = THREE.MathUtils.smoothstep(journeyT, 1.9, 2.75);
          const cloudOut = 1 - THREE.MathUtils.smoothstep(journeyT, 4.15, 4.85);
          const cloudMasterAlpha = Math.max(0, cloudIn * cloudOut);
          const lanternCloudGlow =
            THREE.MathUtils.smoothstep(journeyT, 2.2, 3.1) *
            (1 - THREE.MathUtils.smoothstep(journeyT, 3.8, 4.5));
          for (let i = 0; i < cloudLayers.length; i++) {
            const cl = cloudLayers[i];
            cl.mesh.visible = cloudMasterAlpha > 0.01;
            if (cl.mesh.visible) {
              const passProg = Math.max(0, (journeyT - (1.85 + i * 0.32)) / 2.6);
              cl.mesh.position.y = 26 - passProg * 72;
              cl.mesh.scale.setScalar(1 + passProg * 0.42);
              cl.mat.uniforms.uTime.value = elapsed;
              cl.mat.uniforms.uAlpha.value = cloudMasterAlpha * (i === 1 ? 0.88 : 0.68);
              cl.mat.uniforms.uLanternGlow.value = lanternCloudGlow;
            }
          }

          // المرحلة 3: قوس أفق الأرض وغلافه الجوي الأزرق (4.25s – 5.65s) يتلاشى للأسفل قبل الظلام الدامس
          const horizonIn = THREE.MathUtils.smoothstep(journeyT, 4.1, 4.65);
          const horizonOut = 1 - THREE.MathUtils.smoothstep(journeyT, 5.1, 5.68);
          const horizonAlpha = Math.max(0, horizonIn * horizonOut);
          const showHorizon = horizonAlpha > 0.01;
          earthMesh.visible = showHorizon;
          earthHaloMesh.visible = showHorizon;
          if (showHorizon) {
            const sinkProg = Math.max(0, (journeyT - 4.15) / 1.6);
            const ey = -282 - sinkProg * 68;
            earthMesh.position.y = ey;
            earthHaloMesh.position.y = ey;
            earthMat.uniforms.uAlpha.value = horizonAlpha;
            earthHaloMat.uniforms.uAlpha.value = horizonAlpha;
          }

          // المرحلة 3B (5.5s – 6.35s): ظلام دامس صامت بصرياً (Pitch-Black Void)، ثم المرحلة 4 (6.35s – 8.2s): انكشاف الفضاء الحقيقي
          const preClimbStars = (1 - THREE.MathUtils.smoothstep(journeyT, 1.8, 2.7)) * 0.22;
          const stage4Reveal = THREE.MathUtils.smoothstep(journeyT, 6.35, 8.25);
          const effectiveDeepReveal = reducedRef.current ? 1 : Math.max(0, Math.min(1, stage4Reveal));

          smoothReveal = THREE.MathUtils.damp(smoothReveal, effectiveDeepReveal, 2.6, dt);
          smoothWish = THREE.MathUtils.damp(smoothWish, wishStarRef.current, 2.2, dt);

          // حركة كاميرا حرة وعائمة عبر ترددات ضوضائية ناعمة غير دورية (Zero Circular Orbit)
          const t = elapsed * 0.13;
          const driftX =
            Math.sin(t * 0.71) * 4.8 +
            Math.sin(t * 1.37 + 1.9) * 1.9 +
            Math.cos(t * 0.29) * 2.4;
          const driftY =
            Math.sin(t * 0.53 + 0.8) * 3.1 +
            Math.cos(t * 1.11 + 2.4) * 1.3 +
            smoothReveal * 4.4;
          const driftZ =
            28 -
            smoothReveal * 20 +
            Math.sin(t * 0.41 + 1.2) * 4.2 +
            Math.cos(t * 0.83) * 1.6;

          camera.position.set(driftX, driftY, driftZ);

          _target.set(
            Math.sin(t * 0.34 + 0.6) * 16,
            smoothReveal * 6.2 + Math.cos(t * 0.47) * 9.5,
            -96 + Math.sin(t * 0.27) * 12
          );
          camera.lookAt(_target);
          camera.rotation.z += Math.sin(t * 0.23) * 0.028;

          // Parallax لطيف بين طبقات النجوم القريبة والبعيدة
          nearStars.points.position.set(-driftX * 0.16, -driftY * 0.12, 0);
          midStars.points.position.set(-driftX * 0.05, -driftY * 0.04, 0);

          // دوران محوري بطيء جداً وملموس للكواكب والقمر
          giantMesh.rotation.y = elapsed * 0.011;
          marsMesh.rotation.y = elapsed * 0.007;
          moonMesh.rotation.y = elapsed * 0.003;
          iceMesh.rotation.y = elapsed * 0.005;
          giantGroup.position.y = giantBaseY + Math.sin(t * 0.31 + 1.1) * 2.0;
          marsGroup.position.x = marsBaseX + Math.cos(t * 0.26) * 1.6;
          moonGroup.position.y = moonBaseY + Math.sin(t * 0.24 + 0.5) * 1.4;

          // تحديث الـ Shaders (صفر في لحظة الظلام الدامس 5.5s–6.35s)
          nebulaMat.uniforms.uTime.value = elapsed;
          nebulaMat.uniforms.uOpacity.value = effectiveDeepReveal * 0.96;

          const starAlpha = Math.max(preClimbStars, effectiveDeepReveal);
          farStars.mat.uniforms.uTime.value = elapsed;
          farStars.mat.uniforms.uOpacity.value = starAlpha * 0.88;
          midStars.mat.uniforms.uTime.value = elapsed;
          midStars.mat.uniforms.uOpacity.value = starAlpha * 0.95;
          nearStars.mat.uniforms.uTime.value = elapsed;
          nearStars.mat.uniforms.uOpacity.value = starAlpha;

          jwstMat.uniforms.uTime.value = elapsed;
          jwstMat.uniforms.uOpacity.value = effectiveDeepReveal * 0.95;

          const galaxyAlpha = Math.max(0, Math.min(1, (effectiveDeepReveal - 0.15) * 1.2));
          for (let i = 0; i < galaxyMats.length; i++) {
            galaxyMats[i].uniforms.uOpacity.value = galaxyAlpha;
          }

          dustMat.uniforms.uOpacity.value = effectiveDeepReveal * 0.052;
          auroraMat.uniforms.uTime.value = elapsed;
          auroraMat.uniforms.uOpacity.value = Math.max(0, (effectiveDeepReveal - 0.12) * 1.14);

          // تحديث بلورات الجليد الكوني القريبة من الكاميرا
          if (!reducedRef.current) {
            const ip = iceDustGeo.attributes.position as THREE.BufferAttribute;
            const halfW = isMobile ? 24 : 44;
            for (let i = 0; i < iceDustCount; i++) {
              let ix = ip.getX(i) + iceDrift[i * 3] * dt;
              let iy = ip.getY(i) + iceDrift[i * 3 + 1] * dt;
              let iz = ip.getZ(i) + iceDrift[i * 3 + 2] * dt;
              if (ix > halfW) ix = -halfW;
              else if (ix < -halfW) ix = halfW;
              if (iy < -23) iy = 23;
              else if (iy > 23) iy = -23;
              if (iz > 22) iz = -42;
              else if (iz < -42) iz = 22;
              ip.setXYZ(i, ix, iy, iz);
            }
            ip.needsUpdate = true;
          }
          iceDustMat.uniforms.uTime.value = elapsed;
          iceDustMat.uniforms.uOpacity.value = effectiveDeepReveal;

          // تحديث نظام الشُهب النادرة (كل 6 إلى 12 ثانية بعد انكشاف الفضاء)
          if (!reducedRef.current && effectiveDeepReveal > 0.65) {
            nextMeteorIn -= dt;
            if (nextMeteorIn <= 0) {
              spawnMeteor();
              nextMeteorIn = 6.0 + Math.random() * 6.0;
            }
          }
          for (let i = 0; i < meteors.length; i++) {
            const m = meteors[i];
            if (!m.active) continue;
            m.age += dt;
            const prog = m.age / m.duration;
            if (prog >= 1) {
              m.active = false;
              m.mesh.visible = false;
              continue;
            }
            _mDir.copy(m.vel).normalize();
            _mHead.copy(m.start).addScaledVector(m.vel, m.age);
            _mToCam.copy(camera.position).sub(_mHead).normalize();
            _mUp.crossVectors(_mToCam, _mDir).normalize();
            _mToCam.crossVectors(_mDir, _mUp).normalize();
            _mBasis.makeBasis(_mDir, _mUp, _mToCam);
            m.mesh.quaternion.setFromRotationMatrix(_mBasis);
            m.mesh.position.copy(_mHead).addScaledVector(_mDir, -m.length * 0.5);
            m.mesh.scale.set(m.length, isMobile ? 0.95 : 1.25, 1);

            const fadeIn = Math.min(1, prog * 5.0);
            const fadeOut = 1.0 - Math.pow(prog, 1.8);
            m.mat.uniforms.uAlpha.value = fadeIn * fadeOut * 0.92 * effectiveDeepReveal;
          }

          const planetAlpha = Math.max(0, Math.min(1, (effectiveDeepReveal - 0.14) * 1.18));
          giantMat.uniforms.uOpacity.value = planetAlpha;
          giantHalo.mat.uniforms.uOpacity.value = planetAlpha;
          ringMat.uniforms.uOpacity.value = planetAlpha;
          marsMat.uniforms.uOpacity.value = planetAlpha * 0.96;
          marsHalo.mat.uniforms.uOpacity.value = planetAlpha;
          moonMat.uniforms.uOpacity.value = planetAlpha * 0.96;
          moonHalo.mat.uniforms.uOpacity.value = planetAlpha;
          iceMat.uniforms.uOpacity.value = planetAlpha * 0.9;
          iceHalo.mat.uniforms.uOpacity.value = planetAlpha;
          realStarsMat.uniforms.uOpacity.value = planetAlpha * 0.94;
          constMat.opacity = planetAlpha * 0.16;

          // نجم الأمنية الذهبي: يتوهج كنقطة وحيدة في الظلام الدامس ثم يندمج برفق في الفضاء
          const voidStarGlow = reducedRef.current
            ? 0.95
            : THREE.MathUtils.smoothstep(journeyT, 4.9, 5.65) * 0.95;
          wishStarMat.uniforms.uTime.value = elapsed;
          wishStarMat.uniforms.uIntensity.value = Math.max(smoothWish * 0.95, voidStarGlow);

          _vec3.set(
            Math.sin(t * 0.37) * 2.2,
            effectiveDeepReveal * 5.8 + Math.cos(t * 0.41) * 1.5,
            -56
          );
          wishStarGeo.attributes.position.setXYZ(0, _vec3.x, _vec3.y, _vec3.z);
          wishStarGeo.attributes.position.needsUpdate = true;

          renderFrame();
        }

        if (isSoftwareGl) {
          afterDraw(() => tick());
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      const onResize = () => {
        if (disposed) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h);
        farStars.mat.uniforms.uPixelRatio.value = dpr;
        midStars.mat.uniforms.uPixelRatio.value = dpr;
        nearStars.mat.uniforms.uPixelRatio.value = dpr;
        jwstMat.uniforms.uPixelRatio.value = dpr;
        realStarsMat.uniforms.uPixelRatio.value = dpr;
        dustMat.uniforms.uPixelRatio.value = dpr;
        iceDustMat.uniforms.uPixelRatio.value = dpr;
        wishStarMat.uniforms.uPixelRatio.value = dpr;
        for (let i = 0; i < airplanes.length; i++) {
          airplanes[i].strobeMat.uniforms.uPixelRatio.value = dpr;
        }
      };

      window.addEventListener('resize', onResize, { passive: true });
      tick(performance.now());

      return () => {
        disposed = true;
        renderApiRef.current = null;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        window.removeEventListener('resize', onResize);

        for (let i = 0; i < disposables.length; i++) {
          disposables[i].dispose();
        }

        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
      };
    }, []);

    return (
      <div
        ref={mountRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-[100dvh] w-full overflow-hidden"
      />
    );
  }
);
