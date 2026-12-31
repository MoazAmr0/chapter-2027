import {
  Body,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  Observer,
} from 'astronomy-engine';

export type PlanetKey = 'mars' | 'saturn' | 'jupiter' | 'venus' | 'mercury';

export interface SkyBodyInfo {
  id: 'moon' | PlanetKey;
  altitudeDeg: number;
  azimuthDeg: number;
  phaseFraction: number;
  magnitude: number;
  isAboveHorizon: boolean;
  /** زاوية طور القمر بالدرجات (0 = محاق، 90 = تربيع أول، 180 = بدر، 270 = تربيع أخير) */
  moonPhaseAngleDeg?: number;
}

export interface CatalogStarInfo {
  id: string;
  altitudeDeg: number;
  azimuthDeg: number;
  magnitude: number;
  colorHex: string;
}

export interface ConstellationEdge {
  from: string;
  to: string;
  group: 'summer-triangle' | 'big-dipper' | 'scorpius';
}

export interface SkySnapshot2025 {
  dateIso: string;
  hijriDateAr: string;
  observerLat: number;
  observerLon: number;
  moon: SkyBodyInfo;
  planets: SkyBodyInfo[];
  stars: CatalogStarInfo[];
  constellationEdges: ConstellationEdge[];
}

// ليلة 15 يونيو 2025 — الساعة 22:00 بتوقيت مصر الصيفي (UTC+3) = 19:00 UTC
const EVENT_DATE = new Date('2025-06-15T19:00:00Z');
// إحداثيات مصر (الشرقية / القاهرة)
const EGYPT_LAT = 30.5877;
const EGYPT_LON = 31.502;
const EGYPT_ELEVATION_M = 20;

// كتالوج أبرز النجوم الصيفية المرئية في سماء مصر ليلة 15 يونيو (إحداثيات J2000 بالساعات/الدرجات)
const BRIGHT_STARS_J2000: {
  id: string;
  raHours: number;
  decDeg: number;
  mag: number;
  colorHex: string;
}[] = [
  // مثلث الصيف (Summer Triangle)
  { id: 'vega', raHours: 18.6156, decDeg: 38.7837, mag: 0.03, colorHex: '#DCEBFF' },
  { id: 'altair', raHours: 19.8464, decDeg: 8.8683, mag: 0.76, colorHex: '#EEF5FF' },
  { id: 'deneb', raHours: 20.6905, decDeg: 45.2803, mag: 1.25, colorHex: '#FFFFFF' },

  // الدب الأكبر (Big Dipper — Ursa Major)
  { id: 'dubhe', raHours: 11.0621, decDeg: 61.7508, mag: 1.79, colorHex: '#FFE2B0' },
  { id: 'merak', raHours: 11.0307, decDeg: 56.3824, mag: 2.37, colorHex: '#FFFFFF' },
  { id: 'phecda', raHours: 11.8972, decDeg: 53.6948, mag: 2.44, colorHex: '#EEF5FF' },
  { id: 'megrez', raHours: 12.2571, decDeg: 57.0326, mag: 3.31, colorHex: '#EEF5FF' },
  { id: 'alioth', raHours: 12.9005, decDeg: 55.9598, mag: 1.77, colorHex: '#DCEBFF' },
  { id: 'mizar', raHours: 13.3987, decDeg: 54.9254, mag: 2.23, colorHex: '#EEF5FF' },
  { id: 'alkaid', raHours: 13.7923, decDeg: 49.3133, mag: 1.86, colorHex: '#B7D5FF' },

  // كوكبة العقرب (Scorpius) — تشرق جنوباً على ليالي يونيو في مصر
  { id: 'graffias', raHours: 16.0906, decDeg: -19.8055, mag: 2.62, colorHex: '#B7D5FF' },
  { id: 'dschubba', raHours: 16.0056, decDeg: -22.6217, mag: 2.32, colorHex: '#B7D5FF' },
  { id: 'antares', raHours: 16.4901, decDeg: -26.432, mag: 1.09, colorHex: '#FFB67A' },
  { id: 'epsilon_sco', raHours: 16.8362, decDeg: -34.2932, mag: 2.29, colorHex: '#FFD59E' },
  { id: 'shaula', raHours: 17.5601, decDeg: -37.1038, mag: 1.62, colorHex: '#B7D5FF' },

  // نجوم ساطعة إضافية بارزة في سماء 15 يونيو
  { id: 'arcturus', raHours: 14.261, decDeg: 19.1824, mag: -0.05, colorHex: '#FFD294' },
  { id: 'spica', raHours: 13.4199, decDeg: -11.1613, mag: 0.97, colorHex: '#B7D5FF' },
  { id: 'regulus', raHours: 10.1395, decDeg: 11.9672, mag: 1.35, colorHex: '#CFE4FF' },
  { id: 'polaris', raHours: 2.5303, decDeg: 89.2641, mag: 1.98, colorHex: '#FFF5E0' },
  { id: 'alphecca', raHours: 15.5781, decDeg: 26.7147, mag: 2.23, colorHex: '#EEF5FF' },
  { id: 'rasalhague', raHours: 17.5822, decDeg: 12.56, mag: 2.08, colorHex: '#FFFFFF' },
];

export const CONSTELLATION_EDGES: ConstellationEdge[] = [
  // مثلث الصيف
  { from: 'vega', to: 'altair', group: 'summer-triangle' },
  { from: 'altair', to: 'deneb', group: 'summer-triangle' },
  { from: 'deneb', to: 'vega', group: 'summer-triangle' },

  // الدب الأكبر
  { from: 'dubhe', to: 'merak', group: 'big-dipper' },
  { from: 'merak', to: 'phecda', group: 'big-dipper' },
  { from: 'phecda', to: 'megrez', group: 'big-dipper' },
  { from: 'megrez', to: 'dubhe', group: 'big-dipper' },
  { from: 'megrez', to: 'alioth', group: 'big-dipper' },
  { from: 'alioth', to: 'mizar', group: 'big-dipper' },
  { from: 'mizar', to: 'alkaid', group: 'big-dipper' },

  // العقرب
  { from: 'graffias', to: 'antares', group: 'scorpius' },
  { from: 'dschubba', to: 'antares', group: 'scorpius' },
  { from: 'antares', to: 'epsilon_sco', group: 'scorpius' },
  { from: 'epsilon_sco', to: 'shaula', group: 'scorpius' },
];

/** تنسيق التاريخ الهجري المقابل لـ 15 يونيو 2025 تلقائياً عبر Intl.DateTimeFormat */
export function getHijriDateFor15June2025(): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(EVENT_DATE);
  } catch {
    return '19 ذو الحجة 1446 هـ';
  }
}

let cachedSnapshot: SkySnapshot2025 | null = null;

/**
 * يحسب المواقع الفلكية الحقيقية للقمر والكواكب وأبرز النجوم والأبراج
 * كما كانت في سماء مصر (القاهرة/الشرقية) ليلة 15 يونيو 2025 الساعة 22:00 بتوقيت مصر (UTC+3).
 */
export function computeSkySnapshot2025(): SkySnapshot2025 {
  if (cachedSnapshot) return cachedSnapshot;

  const observer = new Observer(EGYPT_LAT, EGYPT_LON, EGYPT_ELEVATION_M);

  // حساب القمر الحقيقي: موقعه في الأفق، نسبة الإضاءة، وزاوية الطور
  const moonEq = Equator(Body.Moon, EVENT_DATE, observer, true, true);
  const moonHor = Horizon(EVENT_DATE, observer, moonEq.ra, moonEq.dec, 'normal');
  const moonIllum = Illumination(Body.Moon, EVENT_DATE);
  const moonPhaseAngle = MoonPhase(EVENT_DATE);

  const moon: SkyBodyInfo = {
    id: 'moon',
    altitudeDeg: moonHor.altitude,
    azimuthDeg: moonHor.azimuth,
    phaseFraction: moonIllum.phase_fraction,
    magnitude: moonIllum.mag,
    isAboveHorizon: moonHor.altitude > 0,
    moonPhaseAngleDeg: moonPhaseAngle,
  };

  // حساب مواقع الكواكب الأساسية الحقيقية
  const planetDefs: { key: PlanetKey; body: Body }[] = [
    { key: 'mars', body: Body.Mars },
    { key: 'saturn', body: Body.Saturn },
    { key: 'jupiter', body: Body.Jupiter },
    { key: 'venus', body: Body.Venus },
    { key: 'mercury', body: Body.Mercury },
  ];

  const planets: SkyBodyInfo[] = planetDefs.map(({ key, body }) => {
    const eq = Equator(body, EVENT_DATE, observer, true, true);
    const hor = Horizon(EVENT_DATE, observer, eq.ra, eq.dec, 'normal');
    const ill = Illumination(body, EVENT_DATE);
    return {
      id: key,
      altitudeDeg: hor.altitude,
      azimuthDeg: hor.azimuth,
      phaseFraction: ill.phase_fraction,
      magnitude: ill.mag,
      isAboveHorizon: hor.altitude > 0,
    };
  });

  // تحويل إحداثيات النجوم الحقيقية إلى أفق سماء مصر تلك الليلة
  const stars: CatalogStarInfo[] = BRIGHT_STARS_J2000.map((s) => {
    const hor = Horizon(EVENT_DATE, observer, s.raHours, s.decDeg, 'normal');
    return {
      id: s.id,
      altitudeDeg: hor.altitude,
      azimuthDeg: hor.azimuth,
      magnitude: s.mag,
      colorHex: s.colorHex,
    };
  });

  cachedSnapshot = {
    dateIso: EVENT_DATE.toISOString(),
    hijriDateAr: getHijriDateFor15June2025(),
    observerLat: EGYPT_LAT,
    observerLon: EGYPT_LON,
    moon,
    planets,
    stars,
    constellationEdges: CONSTELLATION_EDGES,
  };

  return cachedSnapshot;
}

/**
 * يحوّل إحداثيات الأفق الفلكي الحقيقي (Altitude / Azimuth) إلى موضع ثلاثي الأبعاد
 * موجّه بحيث تنظر الكاميرا نحو السماء الجنوبية-الغربية (السمت المركزي 210°، الارتفاع 28°)
 * ليظهر المريخ والدب الأكبر ومثلث الصيف والعقرب بنسبهم السماوية الحقيقية.
 */
export function horizontalToSkyVector(
  altitudeDeg: number,
  azimuthDeg: number,
  radius: number,
  centerAzDeg = 205,
  centerAltDeg = 26
): [number, number, number] {
  const azRad = ((azimuthDeg - centerAzDeg) * Math.PI) / 180;
  const altRad = (altitudeDeg * Math.PI) / 180;
  const tiltRad = (centerAltDeg * Math.PI) / 180;

  // تحويل مبدئي لإحداثيات كروية (-Z للأمام، +X لليمين، +Y للأعلى)
  const cosAlt = Math.cos(altRad);
  const x = radius * cosAlt * Math.sin(azRad);
  const y0 = radius * Math.sin(altRad);
  const z0 = -radius * cosAlt * Math.cos(azRad);

  // إمالة بسيطة لمحور الرؤية للأعلى لتبدو قبة السماء في زاوية طبيعية ومريحة
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const y = y0 * cosT + z0 * sinT;
  const z = -y0 * sinT + z0 * cosT;

  return [x, y, z];
}
