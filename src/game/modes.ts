import { LayoutId } from './layouts';
import {
  generateBossSequence,
  getCompatiblePoolForAct,
} from './curriculum';

export type RunType = 'campaign' | 'daily' | 'endless';

export type DailyArchetype = 'moth' | 'beetle' | 'pendulum' | 'obelisk';

export interface DailyWaveEnemySpec {
  archetype: DailyArchetype;
  word: string;
  laneRatio: number; // 0..1 normalized horizontal spawn lane
}

export interface DailyChallengeSpec {
  dateKey: string; // YYYY-MM-DD (UTC)
  seedCode: string; // e.g. #4F9A
  title: string;
  subtitle: string;
  wavesCount: number;
  enemiesPerWave: number;
  baseSpeed: number;
  spawnInterval: number;
  waveEnemies: DailyWaveEnemySpec[][];
  bossName: string;
  bossTitle: string;
  bossPhases: string[];
  previewWords: string[];
}

export interface EndlessWaveConfig {
  waveNumber: number; // 1-based display wave
  effectiveActIndex: number; // 0..5 curriculum tier
  tierLabel: string;
  enemiesPerWave: number;
  baseSpeed: number;
  spawnInterval: number;
  maxSimultaneous: number;
  isBossAfterWave: boolean;
  bossPhases: number;
  bossName: string;
  bossTitle: string;
}

const DAILY_TITLES = [
  'Vigília do Bronze',
  'Cadência do Pêndulo',
  'Forja do Meio-Dia',
  'Sinfonia do Astrolábio',
  'Ecos da Torre Alta',
  'Compasso de Ferro',
  'Maré dos Sinos',
  'Relógio do Crepúsculo',
  'Pulso da Bigorna',
  'Órbita de Latão',
  'Guarda do Carilhão',
  'Acorde do Eclipse',
] as const;

const DAILY_BOSSES = [
  { name: 'O Cronômetro Solar', title: 'Árbitro do Dia' },
  { name: 'A Engrenagem Meridiana', title: 'Selo das 24 Horas' },
  { name: 'O Pendular do Zênite', title: 'Guardião da Semente' },
  { name: 'O Oráculo Diurno', title: 'Voz da Cadência' },
] as const;

const ENDLESS_BOSSES = [
  { name: 'Sentinela de Bronze', title: 'Guardião da Forja Infinita' },
  { name: 'Colosso do Escapamento', title: 'Engrenagem Perpétua' },
  { name: 'Regente do Abismo', title: 'Maestro das Ondas' },
  { name: 'O Relógio Eterno', title: 'Autômato Sem Fim' },
] as const;

/**
 * Deterministic 32-bit FNV-1a hash for string seeds.
 */
export function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG yielding numbers in [0, 1).
 */
export function createSeededRng(seedStr: string): () => number {
  let a = hashSeedString(seedStr) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns the standardized UTC date key (`YYYY-MM-DD`) so every player worldwide
 * gets the exact same Daily Challenge during the same 24-hour window.
 */
export function getDailyDateKey(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousDailyDateKey(now: Date = new Date()): string {
  const prev = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  return getDailyDateKey(prev);
}

export function getMsUntilNextDailyReset(now: Date = new Date()): number {
  const nextMidnightUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnightUtc - now.getTime());
}

export function formatResetCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Procedurally generates a deterministic, standardized Daily Challenge sequence
 * for the given UTC dateKey and physical keyboard layout.
 */
export function generateDailyChallenge(
  dateKey: string,
  layoutId: LayoutId
): DailyChallengeSpec {
  const seedKey = `carillon_daily_v1:${dateKey}`;
  const rng = createSeededRng(seedKey);
  const seedHash = hashSeedString(seedKey);
  const seedCode = `#${(seedHash & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;

  const title = DAILY_TITLES[Math.floor(rng() * DAILY_TITLES.length)];
  const bossMeta = DAILY_BOSSES[Math.floor(rng() * DAILY_BOSSES.length)];

  // Build standardized 3-wave escalation: Wave 1 (alpha), Wave 2 (shift+nums), Wave 3 (symbols+mastery)
  const wavePools = [
    getCompatiblePoolForAct(layoutId, 2, 1),
    getCompatiblePoolForAct(layoutId, 3, 1),
    getCompatiblePoolForAct(layoutId, 5, 1),
  ];

  const wavesCount = 3;
  const enemiesPerWave = 8;
  const waveEnemies: DailyWaveEnemySpec[][] = [];

  for (let w = 0; w < wavesCount; w++) {
    const pool = wavePools[w];
    const waveList: DailyWaveEnemySpec[] = [];
    const usedRecently: string[] = [];

    for (let i = 0; i < enemiesPerWave; i++) {
      const roll = rng();
      let archetype: DailyArchetype = 'moth';
      if (w === 0) {
        archetype = roll < 0.55 ? 'moth' : roll < 0.85 ? 'beetle' : 'pendulum';
      } else if (w === 1) {
        archetype =
          roll < 0.38 ? 'moth' : roll < 0.65 ? 'beetle' : roll < 0.85 ? 'pendulum' : 'obelisk';
      } else {
        archetype =
          roll < 0.3 ? 'moth' : roll < 0.56 ? 'beetle' : roll < 0.8 ? 'pendulum' : 'obelisk';
      }

      // Avoid repeating the same starting character consecutively for unambiguous targeting
      const prevFirstChars = new Set(usedRecently.slice(-3).map((wd) => wd[0]));
      let candidates = pool.filter((wd) => !prevFirstChars.has(wd[0]) && !usedRecently.includes(wd));
      if (archetype === 'beetle') {
        const longCandidates = candidates.filter((wd) => wd.length >= 4);
        if (longCandidates.length > 0) candidates = longCandidates;
      }
      if (candidates.length === 0) {
        candidates = pool;
      }

      const word = candidates[Math.floor(rng() * candidates.length)] ?? 'bronze';
      usedRecently.push(word);
      const laneRatio = 0.08 + rng() * 0.84;
      waveList.push({ archetype, word, laneRatio });
    }
    waveEnemies.push(waveList);
  }

  // Deterministic 3-phase Daily Boss sequences
  const bossPhases = [
    generateBossSequence(layoutId, 2, 0, rng),
    generateBossSequence(layoutId, 3, 1, rng),
    generateBossSequence(layoutId, 5, 2, rng),
  ];

  const previewWords = [
    ...waveEnemies[0].slice(0, 3).map((e) => e.word),
    ...waveEnemies[1].slice(0, 2).map((e) => e.word),
  ];

  return {
    dateKey,
    seedCode,
    title,
    subtitle: 'Sequência padronizada de 24h · 3 ondas + Chefe do Dia',
    wavesCount,
    enemiesPerWave,
    baseSpeed: 54,
    spawnInterval: 1.9,
    waveEnemies,
    bossName: bossMeta.name,
    bossTitle: bossMeta.title,
    bossPhases,
    previewWords,
  };
}

/**
 * Computes smoothly escalating wave parameters for Endless Mode (Modo Infinito).
 * Difficulty increases continuously with waveIndex (speed, spawn rate, vocabulary complexity,
 * simultaneous threat cap, and Sentinel Bosses every 5 waves).
 */
export function getEndlessWaveConfig(waveIndex: number): EndlessWaveConfig {
  const safeWave = Math.max(0, Math.floor(waveIndex));
  const waveNumber = safeWave + 1;

  // Progressive curriculum escalation across waves:
  // W1-2: Act II (top+home), W3-4: Act III (full alpha), W5-7: Act IV (shift+nums),
  // W8-10: Act V (symbols), W11+: Act VI (full mastery)
  let effectiveActIndex = 1;
  let tierLabel = 'Nível I · Aquecimento';
  if (waveNumber >= 11) {
    effectiveActIndex = 5;
    tierLabel = 'Nível V · Caos da Forja';
  } else if (waveNumber >= 8) {
    effectiveActIndex = 4;
    tierLabel = 'Nível IV · Símbolos';
  } else if (waveNumber >= 5) {
    effectiveActIndex = 3;
    tierLabel = 'Nível III · Números e Shift';
  } else if (waveNumber >= 3) {
    effectiveActIndex = 2;
    tierLabel = 'Nível II · Alfabeto Completo';
  }

  const enemiesPerWave = Math.min(20, 7 + Math.floor(safeWave * 1.15));
  const baseSpeed = Math.min(112, Math.round((46 + safeWave * 4.2) * 10) / 10);
  const spawnInterval = Math.max(0.76, Math.round((2.15 - safeWave * 0.11) * 100) / 100);
  const maxSimultaneous = Math.min(7, 3 + Math.floor(safeWave / 2));

  const isBossAfterWave = waveNumber % 5 === 0;
  const bossTier = Math.floor(waveNumber / 5);
  const bossMeta = ENDLESS_BOSSES[(Math.max(1, bossTier) - 1) % ENDLESS_BOSSES.length];
  const bossPhases = Math.min(5, 2 + bossTier);

  return {
    waveNumber,
    effectiveActIndex,
    tierLabel,
    enemiesPerWave,
    baseSpeed,
    spawnInterval,
    maxSimultaneous,
    isBossAfterWave,
    bossPhases,
    bossName: `${bossMeta.name} ${bossTier > 1 ? `Mk.${bossTier}` : ''}`.trim(),
    bossTitle: bossMeta.title,
  };
}
