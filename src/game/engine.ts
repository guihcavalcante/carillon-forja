import { LayoutId } from './layouts';
import {
  ACTS,
  ActDefinition,
  generateBossSequence,
  getCompatiblePoolForAct,
  getSingleGlyphPoolForAct,
} from './curriculum';
import {
  createSeededRng,
  DailyChallengeSpec,
  generateDailyChallenge,
  getDailyDateKey,
  getEndlessWaveConfig,
  RunType,
} from './modes';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover' | 'replay';
export type GameOutcome = 'none' | 'victory' | 'defeat';

export type EnemyArchetype = 'moth' | 'beetle' | 'pendulum' | 'obelisk' | 'shard' | 'spark';

export interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  word: string;
  typedCount: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  speed: number;
  age: number;
  state: 'approaching' | 'winding_up' | 'lunging' | 'casting' | 'dying';
  stateTimer: number;
  stunTimer: number;
  hitFlash: number;
  armor: number; // >0 for armored beetles until halfway cracked
  orbitAngle: number;
  orbitDir: 1 | -1;
  orbitRadius: number;
  deathTimer: number;
  telegraphProgress: number; // 0..1
  hasToken: boolean;
  isBonus?: boolean;
}

export interface BossEntity {
  name: string;
  title: string;
  x: number;
  y: number;
  targetY: number;
  phasesTotal: number;
  phaseIndex: number; // 0-based
  sequence: string;
  typedCount: number;
  state: 'entering' | 'active' | 'telegraphing' | 'phase_break' | 'defeated';
  stateTimer: number;
  attackCooldown: number;
  telegraphProgress: number;
  hitFlash: number;
  gearAngle: number;
  shakeOffset: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface BeamEffect {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export type GameEventType =
  | 'key_hit'
  | 'key_miss'
  | 'armor_crack'
  | 'enemy_ko'
  | 'boss_spawn'
  | 'boss_phase_break'
  | 'boss_defeat'
  | 'bell_damage'
  | 'telegraph_start'
  | 'carriage_return'
  | 'anomaly_start'
  | 'heal'
  | 'wave_clear'
  | 'act_victory'
  | 'game_over';

export interface GameEvent {
  type: GameEventType;
  x?: number;
  y?: number;
  char?: string;
  combo?: number;
  wordLength?: number;
  isBoss?: boolean;
  archetype?: EnemyArchetype;
  noteIndex?: number;
}

export interface WeakKeyStat {
  char: string;
  misses: number;
}

export interface FrozenRunSummary {
  runType: RunType;
  dailyDateKey: string | null;
  dailySeedCode: string | null;
  outcome: 'victory' | 'defeat';
  actIndex: number;
  actRoman: string;
  actTitle: string;
  score: number;
  bestScore: number;
  wpm: number;
  accuracy: number;
  maxCombo: number;
  enemiesDefeated: number;
  bossDefeated: boolean;
  bossesDefeated: number;
  bossHpRemainingPct: number;
  waveReached: number;
  totalWaves: number;
  elapsedSec: number;
  weakestKeys: WeakKeyStat[];
}

export interface GameEngineState {
  mode: GameMode;
  runType: RunType;
  runSeed: string;
  simRng: () => number;
  simTick: number;
  dailySpec: DailyChallengeSpec | null;
  dailyDateKey: string | null;
  dailyRng: (() => number) | null;
  endlessTierLabel: string;
  bossesDefeated: number;
  outcome: GameOutcome;
  layoutId: LayoutId;
  actIndex: number;
  waveIndex: number;
  enemiesSpawnedInWave: number;
  enemiesDefeatedInWave: number;
  enemiesDefeatedTotal: number;
  waveBannerTimer: number;
  waveBannerText: string;

  // Bell Core (Player)
  arenaWidth: number;
  arenaHeight: number;
  bellX: number;
  bellY: number;
  hp: number;
  maxHp: number;
  crackedFlashTimer: number;
  bellPulse: number;
  bellHitFlash: number;
  invulnTimer: number;

  // Rhythm & Overdrive
  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  carriageCharge: number; // 0..100
  rhythmPhase: number; // 0..1 continuous pendulum beat
  beatBpm: number;

  // Typing Telemetry
  elapsedPlayTime: number;
  correctKeystrokes: number;
  totalKeystrokes: number;
  lastHitTime: number;
  hesitationTimer: number;
  keyMisses: Record<string, number>;
  recentHitTimestamps: number[]; // seconds of elapsedPlayTime for rolling WPM

  // Active Entities
  nextEntityId: number;
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  lockedTargetId: number | 'boss' | null;
  spawnTimer: number;
  anomalyTriggeredInWave: boolean;
  anomalyTimer: number;

  // Feel & Juice
  hitstopTimer: number;
  trauma: number;
  defeatDelayTimer: number;
  pendingOutcome: GameOutcome;
  shockwaves: Shockwave[];
  beams: BeamEffect[];
  callouts: FloatingCallout[];
  events: GameEvent[];

  frozenSummary: FrozenRunSummary | null;
}

export const ARENA_WIDTH = 1000;
export const ARENA_HEIGHT = 640;
export const BELL_X = 500;
export const BELL_Y = 556;
export const BELL_HIT_RADIUS = 48;
export const MAX_CONCURRENT_TELEGRAPHS = 2;

export function getAct(actIndex: number): ActDefinition {
  return ACTS[Math.max(0, Math.min(actIndex, ACTS.length - 1))];
}

export function computeMultiplier(combo: number): number {
  if (combo >= 60) return 8;
  if (combo >= 40) return 6;
  if (combo >= 24) return 4;
  if (combo >= 12) return 3;
  if (combo >= 5) return 2;
  return 1;
}

export function computeWpm(state: GameEngineState): number {
  if (state.elapsedPlayTime < 0.8 || state.correctKeystrokes === 0) return 0;
  // Blend overall WPM with recent 12s window so it feels responsive yet stable
  const overall = (state.correctKeystrokes / 5) / (state.elapsedPlayTime / 60);
  const windowSec = 12;
  const cutoff = state.elapsedPlayTime - windowSec;
  const recentCount = state.recentHitTimestamps.filter((t) => t >= cutoff).length;
  if (state.elapsedPlayTime < 4) {
    return Math.round(overall);
  }
  const recent = (recentCount / 5) / (Math.min(state.elapsedPlayTime, windowSec) / 60);
  return Math.round(overall * 0.45 + recent * 0.55);
}

export function computeAccuracy(state: GameEngineState): number {
  if (state.totalKeystrokes === 0) return 100;
  return Math.round((state.correctKeystrokes / state.totalKeystrokes) * 100);
}

export function getWeakestKeys(keyMisses: Record<string, number>, limit = 3): WeakKeyStat[] {
  return Object.entries(keyMisses)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([char, misses]) => ({ char, misses }));
}

function createDefaultRunSeed(): string {
  const rand = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return `run_${Date.now().toString(36)}_${rand}`;
}

export function createInitialState(
  layoutId: LayoutId = 'us-ansi',
  actIndex = 0,
  bestScore = 0,
  mode: GameMode = 'title',
  runSeed?: string
): GameEngineState {
  const act = getAct(actIndex);
  const seed = runSeed ?? createDefaultRunSeed();
  return {
    mode,
    runType: 'campaign',
    runSeed: seed,
    simRng: createSeededRng(`carillon_run:${seed}`),
    simTick: 0,
    dailySpec: null,
    dailyDateKey: null,
    dailyRng: null,
    endlessTierLabel: '',
    bossesDefeated: 0,
    outcome: 'none',
    layoutId,
    actIndex: act.index,
    waveIndex: 0,
    enemiesSpawnedInWave: 0,
    enemiesDefeatedInWave: 0,
    enemiesDefeatedTotal: 0,
    waveBannerTimer: 2.2,
    waveBannerText: `Ato ${act.roman} · ${act.title}`,

    arenaWidth: ARENA_WIDTH,
    arenaHeight: ARENA_HEIGHT,
    bellX: BELL_X,
    bellY: BELL_Y,
    hp: 5,
    maxHp: 5,
    crackedFlashTimer: 0,
    bellPulse: 0,
    bellHitFlash: 0,
    invulnTimer: 0,

    score: 0,
    bestScore,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    carriageCharge: 0,
    rhythmPhase: 0,
    beatBpm: 92 + act.index * 6,

    elapsedPlayTime: 0,
    correctKeystrokes: 0,
    totalKeystrokes: 0,
    lastHitTime: 0,
    hesitationTimer: 0,
    keyMisses: {},
    recentHitTimestamps: [],

    nextEntityId: 1,
    enemies: [],
    boss: null,
    lockedTargetId: null,
    spawnTimer: 0.65,
    anomalyTriggeredInWave: false,
    anomalyTimer: 0,

    hitstopTimer: 0,
    trauma: 0,
    defeatDelayTimer: 0,
    pendingOutcome: 'none',
    shockwaves: [],
    beams: [],
    callouts: [],
    events: [],

    frozenSummary: null,
  };
}

export function startActRun(
  state: GameEngineState,
  actIndex: number,
  layoutId: LayoutId,
  bestScore: number,
  runSeed?: string
): GameEngineState {
  void state;
  const next = createInitialState(layoutId, actIndex, bestScore, 'playing', runSeed);
  return next;
}

export function startDailyRun(
  layoutId: LayoutId,
  dateKey: string = getDailyDateKey(),
  bestScore = 0
): GameEngineState {
  const dailySpec = generateDailyChallenge(dateKey, layoutId);
  const dailyRng = createSeededRng(`carillon_daily_runtime:${dailySpec.dateKey}`);
  const next = createInitialState(layoutId, 2, bestScore, 'playing', dailySpec.dateKey);
  next.runType = 'daily';
  next.dailySpec = dailySpec;
  next.dailyDateKey = dailySpec.dateKey;
  next.dailyRng = dailyRng;
  next.simRng = dailyRng;
  next.beatBpm = 104;
  next.waveBannerText = `Desafio Diário · ${dailySpec.title}`;
  next.waveBannerTimer = 2.5;
  return next;
}

export function startEndlessRun(
  layoutId: LayoutId,
  bestScore = 0,
  runSeed?: string
): GameEngineState {
  const waveCfg = getEndlessWaveConfig(0);
  const next = createInitialState(layoutId, waveCfg.effectiveActIndex, bestScore, 'playing', runSeed);
  next.runType = 'endless';
  next.endlessTierLabel = waveCfg.tierLabel;
  next.beatBpm = 98;
  next.waveBannerText = `Modo Infinito · Onda 1 · ${waveCfg.tierLabel}`;
  next.waveBannerTimer = 2.5;
  return next;
}

export function createReplayEngineState(params: {
  runType: RunType;
  actIndex: number;
  dailyDateKey: string | null;
  layoutId: LayoutId;
  seed: string;
  bestScore?: number;
}): GameEngineState {
  const best = params.bestScore ?? 0;
  let state: GameEngineState;
  if (params.runType === 'daily') {
    state = startDailyRun(params.layoutId, params.dailyDateKey ?? params.seed, best);
  } else if (params.runType === 'endless') {
    state = startEndlessRun(params.layoutId, best, params.seed);
  } else {
    state = createInitialState(params.layoutId, params.actIndex, best, 'replay', params.seed);
  }
  state.mode = 'replay';
  return state;
}

function pushCallout(
  state: GameEngineState,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1
) {
  state.callouts.push({
    id: state.nextEntityId++,
    x,
    y,
    text,
    color,
    life: 0.9,
    maxLife: 0.9,
    scale,
  });
}

function countActiveTelegraphs(state: GameEngineState): number {
  let count = 0;
  for (const e of state.enemies) {
    if (e.hasToken && e.state !== 'dying') count++;
  }
  return count;
}

function pickUniqueWord(
  state: GameEngineState,
  pool: string[],
  rng: () => number
): string {
  // Avoid duplicate starting characters among living enemies so targeting is unambiguous!
  const usedFirstChars = new Set<string>();
  for (const e of state.enemies) {
    if (e.state !== 'dying' && e.typedCount < e.word.length) {
      usedFirstChars.add(e.word[e.typedCount]);
    }
  }
  if (state.boss && state.boss.state !== 'defeated' && state.boss.typedCount < state.boss.sequence.length) {
    usedFirstChars.add(state.boss.sequence[state.boss.typedCount]);
  }

  const preferred = pool.filter((w) => !usedFirstChars.has(w[0]));
  const source = preferred.length > 0 ? preferred : pool;
  return source[Math.floor(rng() * source.length)] ?? 'fada';
}

export function spawnWaveEnemy(
  state: GameEngineState,
  rng?: () => number,
  forcedArchetype?: EnemyArchetype
): EnemyEntity {
  const effectiveRng =
    state.runType === 'daily' && state.dailyRng ? state.dailyRng : (rng ?? state.simRng);
  const margin = 120;

  let archetype: EnemyArchetype = forcedArchetype ?? 'moth';
  let word = '';
  let x = margin + effectiveRng() * (state.arenaWidth - margin * 2);
  let y = 48 + effectiveRng() * 24;
  let baseSpeed = getAct(state.actIndex).baseSpeed * (1 + state.waveIndex * 0.09);

  if (state.runType === 'daily' && state.dailySpec && !forcedArchetype) {
    const waveList = state.dailySpec.waveEnemies[state.waveIndex] ?? state.dailySpec.waveEnemies[0];
    const spec = waveList[state.enemiesSpawnedInWave % waveList.length];
    archetype = spec.archetype;
    word = spec.word;
    x = margin + spec.laneRatio * (state.arenaWidth - margin * 2);
    y = 54;
    baseSpeed = state.dailySpec.baseSpeed * (1 + state.waveIndex * 0.1);
  } else {
    const endlessCfg = state.runType === 'endless' ? getEndlessWaveConfig(state.waveIndex) : null;
    const effectiveActIndex = endlessCfg ? endlessCfg.effectiveActIndex : state.actIndex;
    const effectiveWaveForPool = endlessCfg ? state.waveIndex % 2 : state.waveIndex;
    const pool = getCompatiblePoolForAct(state.layoutId, effectiveActIndex, effectiveWaveForPool);

    if (!forcedArchetype) {
      const roll = effectiveRng();
      if (effectiveActIndex === 0) {
        archetype = state.waveIndex === 0 ? 'moth' : roll < 0.72 ? 'moth' : 'beetle';
      } else if (effectiveActIndex === 1) {
        archetype = roll < 0.55 ? 'moth' : roll < 0.85 ? 'beetle' : 'pendulum';
      } else {
        archetype =
          roll < 0.38
            ? 'moth'
            : roll < 0.62
              ? 'beetle'
              : roll < 0.82
                ? 'pendulum'
                : 'obelisk';
      }
    }

    word = pickUniqueWord(state, pool, effectiveRng);
    if (archetype === 'beetle' && word.length < 4) {
      const longer = pool.filter((w) => w.length >= 4);
      if (longer.length > 0) word = pickUniqueWord(state, longer, effectiveRng);
    }
    if (archetype === 'spark') {
      const shortPool = pool.filter((w) => w.length <= 4);
      word = pickUniqueWord(state, shortPool.length > 0 ? shortPool : pool, effectiveRng);
    }

    if (archetype === 'spark') {
      x = effectiveRng() < 0.5 ? 60 : state.arenaWidth - 60;
      y = 140 + effectiveRng() * 140;
    }

    if (endlessCfg) {
      baseSpeed = endlessCfg.baseSpeed;
    } else if (state.runType === 'daily' && state.dailySpec) {
      baseSpeed = state.dailySpec.baseSpeed * (1 + state.waveIndex * 0.1);
    }
  }

  const speedMap: Record<EnemyArchetype, number> = {
    moth: baseSpeed * 1.05,
    beetle: baseSpeed * 0.78,
    pendulum: baseSpeed * 0.92,
    obelisk: baseSpeed * 0.72,
    shard: baseSpeed * 1.45,
    spark: baseSpeed * 2.1,
  };

  const dx = state.bellX - x;
  const dy = state.bellY - y;
  const dist = Math.hypot(dx, dy) || 1;
  const orbitAngle = Math.atan2(y - state.bellY, x - state.bellX);

  const entity: EnemyEntity = {
    id: state.nextEntityId++,
    archetype,
    word,
    typedCount: 0,
    x,
    y,
    vx:
      archetype === 'spark'
        ? x < state.bellX
          ? speedMap.spark
          : -speedMap.spark
        : (dx / dist) * speedMap[archetype],
    vy: archetype === 'spark' ? 8 : (dy / dist) * speedMap[archetype],
    baseX: x,
    speed: speedMap[archetype],
    age: 0,
    state: 'approaching',
    stateTimer: 0,
    stunTimer: 0,
    hitFlash: 0,
    armor: archetype === 'beetle' ? 1 : 0,
    orbitAngle,
    orbitDir: effectiveRng() < 0.5 ? 1 : -1,
    orbitRadius: dist,
    deathTimer: 0,
    telegraphProgress: 0,
    hasToken: false,
    isBonus: archetype === 'spark',
  };

  state.enemies.push(entity);
  return entity;
}

function spawnShardFrom(
  state: GameEngineState,
  originX: number,
  originY: number,
  rng?: () => number
) {
  const effectiveRng =
    state.runType === 'daily' && state.dailyRng ? state.dailyRng : (rng ?? state.simRng);
  const endlessCfg = state.runType === 'endless' ? getEndlessWaveConfig(state.waveIndex) : null;
  const effectiveActIndex = endlessCfg
    ? endlessCfg.effectiveActIndex
    : state.runType === 'daily'
      ? 3
      : state.actIndex;
  const glyphs = getSingleGlyphPoolForAct(state.layoutId, effectiveActIndex);
  const word = pickUniqueWord(state, glyphs, effectiveRng);
  const dx = state.bellX - originX;
  const dy = state.bellY - originY;
  const dist = Math.hypot(dx, dy) || 1;
  const baseSpeed = endlessCfg
    ? endlessCfg.baseSpeed
    : state.runType === 'daily' && state.dailySpec
      ? state.dailySpec.baseSpeed
      : getAct(state.actIndex).baseSpeed;
  const speed = baseSpeed * 1.38;

  state.enemies.push({
    id: state.nextEntityId++,
    archetype: 'shard',
    word,
    typedCount: 0,
    x: originX,
    y: originY,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    baseX: originX,
    speed,
    age: 0,
    state: 'approaching',
    stateTimer: 0,
    stunTimer: 0,
    hitFlash: 0,
    armor: 0,
    orbitAngle: 0,
    orbitDir: 1,
    orbitRadius: dist,
    deathTimer: 0,
    telegraphProgress: 0,
    hasToken: false,
  });
}

export function spawnActBoss(
  state: GameEngineState,
  rng?: () => number
): BossEntity {
  const effectiveRng =
    state.runType === 'daily' && state.dailyRng ? state.dailyRng : (rng ?? state.simRng);
  let name: string;
  let title: string;
  let phasesTotal: number;
  let sequence: string;

  if (state.runType === 'daily' && state.dailySpec) {
    name = state.dailySpec.bossName;
    title = state.dailySpec.bossTitle;
    phasesTotal = state.dailySpec.bossPhases.length;
    sequence = state.dailySpec.bossPhases[0] ?? generateBossSequence(state.layoutId, 3, 0, effectiveRng);
  } else if (state.runType === 'endless') {
    const waveCfg = getEndlessWaveConfig(state.waveIndex);
    name = waveCfg.bossName;
    title = waveCfg.bossTitle;
    phasesTotal = waveCfg.bossPhases;
    sequence = generateBossSequence(state.layoutId, waveCfg.effectiveActIndex, 0, effectiveRng);
  } else {
    const act = getAct(state.actIndex);
    name = act.bossName;
    title = act.bossTitle;
    phasesTotal = act.bossPhases;
    sequence = generateBossSequence(state.layoutId, state.actIndex, 0, effectiveRng);
  }

  const boss: BossEntity = {
    name,
    title,
    x: state.bellX,
    y: -90,
    targetY: 165,
    phasesTotal,
    phaseIndex: 0,
    sequence,
    typedCount: 0,
    state: 'entering',
    stateTimer: 1.15,
    attackCooldown: 4.5,
    telegraphProgress: 0,
    hitFlash: 0,
    gearAngle: 0,
    shakeOffset: 0,
  };
  state.boss = boss;
  state.waveBannerText = `${name} · ${title}`;
  state.waveBannerTimer = 2.6;
  state.events.push({ type: 'boss_spawn', x: boss.x, y: boss.targetY, isBoss: true });
  return boss;
}

function createFrozenSummary(
  state: GameEngineState,
  outcome: 'victory' | 'defeat'
): FrozenRunSummary {
  const act = getAct(state.actIndex);
  const bestScore = Math.max(state.bestScore, state.score);
  let bossHpRemainingPct = 0;
  if (state.boss && state.boss.state !== 'defeated') {
    const remainingPhases = state.boss.phasesTotal - state.boss.phaseIndex;
    const currentRatio =
      1 - state.boss.typedCount / Math.max(1, state.boss.sequence.length);
    bossHpRemainingPct = Math.round(
      (((remainingPhases - 1) + currentRatio) / state.boss.phasesTotal) * 100
    );
  } else if (outcome === 'defeat' && !state.boss) {
    bossHpRemainingPct = 100;
  }

  let actRoman = act.roman;
  let actTitle = act.title;
  let totalWaves = act.wavesCount;
  let waveReached = Math.min(state.waveIndex + 1, act.wavesCount);

  if (state.runType === 'daily' && state.dailySpec) {
    actRoman = state.dailySpec.seedCode;
    actTitle = state.dailySpec.title;
    totalWaves = state.dailySpec.wavesCount;
    waveReached = Math.min(state.waveIndex + 1, totalWaves);
  } else if (state.runType === 'endless') {
    actRoman = '∞';
    actTitle = 'Modo Infinito';
    totalWaves = 0;
    waveReached = state.waveIndex + 1;
  }

  return {
    runType: state.runType,
    dailyDateKey: state.dailyDateKey,
    dailySeedCode: state.dailySpec?.seedCode ?? null,
    outcome,
    actIndex: state.actIndex,
    actRoman,
    actTitle,
    score: Math.round(state.score),
    bestScore: Math.round(bestScore),
    wpm: computeWpm(state),
    accuracy: computeAccuracy(state),
    maxCombo: state.maxCombo,
    enemiesDefeated: state.enemiesDefeatedTotal,
    bossDefeated: state.runType === 'endless' ? state.bossesDefeated > 0 : outcome === 'victory',
    bossesDefeated: state.bossesDefeated,
    bossHpRemainingPct,
    waveReached,
    totalWaves,
    elapsedSec: Math.round(state.elapsedPlayTime),
    weakestKeys: getWeakestKeys(state.keyMisses, 3),
  };
}

function damageBell(state: GameEngineState, damage = 1) {
  if (state.invulnTimer > 0 || state.pendingOutcome !== 'none') return;
  state.hp = Math.max(0, state.hp - damage);
  state.combo = 0;
  state.multiplier = 1;
  state.bellHitFlash = 0.25;
  state.crackedFlashTimer = 0.55;
  state.invulnTimer = 0.35;
  state.trauma = Math.min(1, state.trauma + 0.65);
  state.hitstopTimer = 0.055;
  state.shockwaves.push({
    x: state.bellX,
    y: state.bellY,
    radius: 26,
    maxRadius: 210,
    alpha: 0.9,
    color: '#E05344',
  });
  state.events.push({ type: 'bell_damage', x: state.bellX, y: state.bellY });
  pushCallout(state, state.bellX, state.bellY - 58, 'IMPACTO!', '#E05344', 1.15);

  if (state.hp <= 0) {
    state.pendingOutcome = 'defeat';
    state.defeatDelayTimer = 0.55;
    state.lockedTargetId = null;
  }
}

export function getSuggestedTarget(
  state: GameEngineState
): { text: string; typedCount: number; nextChar: string; targetType: 'enemy' | 'boss' } | null {
  if (state.lockedTargetId === 'boss' && state.boss && state.boss.state !== 'defeated') {
    const ch = state.boss.sequence[state.boss.typedCount];
    if (ch) {
      return {
        text: state.boss.sequence,
        typedCount: state.boss.typedCount,
        nextChar: ch,
        targetType: 'boss',
      };
    }
  }
  if (typeof state.lockedTargetId === 'number') {
    const e = state.enemies.find((en) => en.id === state.lockedTargetId && en.state !== 'dying');
    if (e && e.typedCount < e.word.length) {
      return {
        text: e.word,
        typedCount: e.typedCount,
        nextChar: e.word[e.typedCount],
        targetType: 'enemy',
      };
    }
  }

  // Otherwise suggest the most urgent living enemy (closest to bell) or boss
  let closest: EnemyEntity | null = null;
  let minDist = Infinity;
  for (const e of state.enemies) {
    if (e.state === 'dying' || e.typedCount >= e.word.length) continue;
    const d = Math.hypot(e.x - state.bellX, e.y - state.bellY);
    const weight = e.archetype === 'shard' ? d * 0.72 : d;
    if (weight < minDist) {
      minDist = weight;
      closest = e;
    }
  }
  if (closest) {
    return {
      text: closest.word,
      typedCount: closest.typedCount,
      nextChar: closest.word[closest.typedCount],
      targetType: 'enemy',
    };
  }
  if (state.boss && state.boss.state !== 'defeated' && state.boss.typedCount < state.boss.sequence.length) {
    return {
      text: state.boss.sequence,
      typedCount: state.boss.typedCount,
      nextChar: state.boss.sequence[state.boss.typedCount],
      targetType: 'boss',
    };
  }
  return null;
}

export function triggerCarriageReturn(state: GameEngineState): boolean {
  if ((state.mode !== 'playing' && state.mode !== 'replay') || state.pendingOutcome !== 'none') {
    return false;
  }
  if (state.carriageCharge < 100) return false;

  state.carriageCharge = 0;
  state.hitstopTimer = 0.07;
  state.trauma = Math.min(1, state.trauma + 0.72);
  state.bellPulse = 1;
  state.shockwaves.push({
    x: state.bellX,
    y: state.bellY,
    radius: 30,
    maxRadius: 720,
    alpha: 1,
    color: '#F2CF83',
  });

  let clearedCount = 0;
  for (const e of state.enemies) {
    if (e.state === 'dying') continue;
    if (e.archetype === 'shard') {
      e.state = 'dying';
      e.deathTimer = 0.25;
      e.vx *= -1.4;
      e.vy = -120;
      clearedCount++;
      continue;
    }
    const dx = e.x - state.bellX;
    const dy = e.y - state.bellY;
    const dist = Math.hypot(dx, dy) || 1;
    e.x = Math.max(70, Math.min(state.arenaWidth - 70, e.x + (dx / dist) * 155));
    e.y = Math.max(55, e.y + (dy / dist) * 155);
    e.stunTimer = 2.4;
    e.hitFlash = 0.16;
    e.telegraphProgress = 0;
    if (e.state === 'winding_up' || e.state === 'lunging') {
      e.state = 'approaching';
      e.hasToken = false;
    }
    clearedCount++;
  }

  if (state.boss && state.boss.state !== 'defeated') {
    state.boss.attackCooldown = Math.max(state.boss.attackCooldown, 4.0);
    state.boss.telegraphProgress = 0;
    if (state.boss.state === 'telegraphing') state.boss.state = 'active';
    state.boss.hitFlash = 0.2;
  }

  state.score += 150 + clearedCount * 30;
  pushCallout(state, state.bellX, state.bellY - 86, 'RETORNO DE CARRO!', '#F2CF83', 1.35);
  state.events.push({ type: 'carriage_return', x: state.bellX, y: state.bellY });
  return true;
}

export function handleKeyInput(
  state: GameEngineState,
  char: string,
  rng?: () => number
): { hit: boolean; completed: boolean } {
  if ((state.mode !== 'playing' && state.mode !== 'replay') || state.pendingOutcome !== 'none') {
    return { hit: false, completed: false };
  }
  if (!char || char.length !== 1) {
    return { hit: false, completed: false };
  }

  state.totalKeystrokes++;
  state.hesitationTimer = 0;

  // Validate existing locked target
  let lockedEnemy: EnemyEntity | undefined;
  if (typeof state.lockedTargetId === 'number') {
    lockedEnemy = state.enemies.find(
      (e) => e.id === state.lockedTargetId && e.state !== 'dying'
    );
    if (!lockedEnemy) state.lockedTargetId = null;
  }

  let targetBoss: BossEntity | null =
    state.lockedTargetId === 'boss' &&
    state.boss &&
    (state.boss.state === 'active' || state.boss.state === 'telegraphing')
      ? state.boss
      : null;

  // Allow intercepting a single-glyph shard even if locked on Boss!
  if (targetBoss && targetBoss.sequence[targetBoss.typedCount] !== char) {
    const matchingShard = state.enemies
      .filter((e) => e.state !== 'dying' && e.archetype === 'shard' && e.word[e.typedCount] === char)
      .sort((a, b) => b.y - a.y)[0];
    if (matchingShard) {
      lockedEnemy = matchingShard;
      targetBoss = null;
      state.lockedTargetId = matchingShard.id;
    }
  }

  // Acquire new target if none locked
  if (!lockedEnemy && !targetBoss) {
    const candidates = state.enemies.filter(
      (e) => e.state !== 'dying' && e.typedCount < e.word.length && e.word[e.typedCount] === char
    );
    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        const scoreA =
          (a.archetype === 'shard' ? -220 : 0) +
          Math.hypot(a.x - state.bellX, a.y - state.bellY);
        const scoreB =
          (b.archetype === 'shard' ? -220 : 0) +
          Math.hypot(b.x - state.bellX, b.y - state.bellY);
        return scoreA - scoreB;
      });
      lockedEnemy = candidates[0];
      state.lockedTargetId = lockedEnemy.id;
    } else if (
      state.boss &&
      (state.boss.state === 'active' || state.boss.state === 'telegraphing') &&
      state.boss.sequence[state.boss.typedCount] === char
    ) {
      targetBoss = state.boss;
      state.lockedTargetId = 'boss';
    }
  }

  // Evaluate hit on locked enemy
  if (lockedEnemy) {
    const expected = lockedEnemy.word[lockedEnemy.typedCount];
    if (expected === char) {
      lockedEnemy.typedCount++;
      lockedEnemy.hitFlash = 0.085;
      // Knockback slightly away from bell
      const dx = lockedEnemy.x - state.bellX;
      const dy = lockedEnemy.y - state.bellY;
      const dist = Math.hypot(dx, dy) || 1;
      if (lockedEnemy.archetype !== 'spark') {
        lockedEnemy.x += (dx / dist) * 14;
        lockedEnemy.y = Math.max(44, lockedEnemy.y + (dy / dist) * 14);
      }

      // Check armor crack on beetle
      if (
        lockedEnemy.armor > 0 &&
        lockedEnemy.typedCount >= Math.ceil(lockedEnemy.word.length / 2)
      ) {
        lockedEnemy.armor = 0;
        lockedEnemy.stunTimer = Math.max(lockedEnemy.stunTimer, 0.5);
        lockedEnemy.telegraphProgress = 0;
        if (lockedEnemy.state === 'winding_up') {
          lockedEnemy.state = 'approaching';
          lockedEnemy.hasToken = false;
        }
        state.trauma = Math.min(1, state.trauma + 0.25);
        state.events.push({
          type: 'armor_crack',
          x: lockedEnemy.x,
          y: lockedEnemy.y,
        });
        pushCallout(state, lockedEnemy.x, lockedEnemy.y - 28, 'CARAPAÇA QUEBRADA', '#D4A855', 0.9);
      }

      registerCorrectHit(state, lockedEnemy.x, lockedEnemy.y, char, lockedEnemy.typedCount);

      if (lockedEnemy.typedCount >= lockedEnemy.word.length) {
        // Enemy defeated!
        lockedEnemy.state = 'dying';
        lockedEnemy.deathTimer = 0.34;
        lockedEnemy.hasToken = false;
        lockedEnemy.vx = (dx / dist) * 110;
        lockedEnemy.vy = (dy / dist) * 110 - 35;
        state.lockedTargetId = null;

        const isBonus = Boolean(lockedEnemy.isBonus);
        const wordBonus = lockedEnemy.word.length * 25 * state.multiplier;
        state.score += isBonus ? wordBonus * 2 : wordBonus;
        state.carriageCharge = Math.min(100, state.carriageCharge + (isBonus ? 35 : 9));

        if (lockedEnemy.archetype !== 'shard' && !isBonus) {
          state.enemiesDefeatedInWave++;
        }
        state.enemiesDefeatedTotal++;
        state.hitstopTimer = 0.036;
        state.trauma = Math.min(1, state.trauma + 0.28);

        state.shockwaves.push({
          x: lockedEnemy.x,
          y: lockedEnemy.y,
          radius: 10,
          maxRadius: isBonus ? 140 : 88,
          alpha: 0.85,
          color: isBonus ? '#45B89A' : '#E6B450',
        });

        state.events.push({
          type: 'enemy_ko',
          x: lockedEnemy.x,
          y: lockedEnemy.y,
          combo: state.combo,
          wordLength: lockedEnemy.word.length,
          archetype: lockedEnemy.archetype,
        });

        if (isBonus) {
          if (state.hp < state.maxHp) {
            state.hp++;
            state.events.push({ type: 'heal', x: state.bellX, y: state.bellY });
            pushCallout(state, lockedEnemy.x, lockedEnemy.y - 22, '+1 SINO RESTAURADO!', '#45B89A', 1.15);
          } else {
            pushCallout(state, lockedEnemy.x, lockedEnemy.y - 22, `+${wordBonus * 2} RESSONÂNCIA!`, '#F2CF83', 1.1);
          }
        } else {
          pushCallout(state, lockedEnemy.x, lockedEnemy.y - 20, `+${wordBonus}`, '#F2CF83', 0.95);
        }

        return { hit: true, completed: true };
      }

      return { hit: true, completed: false };
    } else {
      registerMiss(state, expected);
      return { hit: false, completed: false };
    }
  }

  // Evaluate hit on Boss
  if (targetBoss) {
    const expected = targetBoss.sequence[targetBoss.typedCount];
    if (expected === char) {
      targetBoss.typedCount++;
      targetBoss.hitFlash = 0.09;
      targetBoss.shakeOffset = 8;
      // Typing cleanly slows boss attack slightly
      targetBoss.attackCooldown += 0.08;

      registerCorrectHit(state, targetBoss.x, targetBoss.y + 34, char, targetBoss.typedCount);

      if (targetBoss.typedCount >= targetBoss.sequence.length) {
        // Boss phase broken!
        targetBoss.phaseIndex++;
        state.lockedTargetId = null;
        state.hitstopTimer = 0.075;
        state.trauma = Math.min(1, state.trauma + 0.58);
        state.score += 350 * state.multiplier;
        state.carriageCharge = Math.min(100, state.carriageCharge + 28);

        state.shockwaves.push({
          x: targetBoss.x,
          y: targetBoss.y,
          radius: 25,
          maxRadius: 240,
          alpha: 0.95,
          color: '#F2CF83',
        });

        if (targetBoss.phaseIndex >= targetBoss.phasesTotal) {
          state.bossesDefeated++;
          // Clear any lingering shards
          for (const e of state.enemies) {
            if (e.state !== 'dying') {
              e.state = 'dying';
              e.deathTimer = 0.3;
            }
          }
          state.events.push({
            type: 'boss_defeat',
            x: targetBoss.x,
            y: targetBoss.y,
            isBoss: true,
          });

          if (state.runType === 'endless') {
            // In Endless Mode, defeating a Sentinel Boss repairs +1 HP and escalates to the next wave!
            state.score += 600 * state.multiplier;
            state.boss = null;
            if (state.hp < state.maxHp) {
              state.hp++;
              state.events.push({ type: 'heal', x: state.bellX, y: state.bellY });
              pushCallout(state, targetBoss.x, targetBoss.y, 'SENTINELA SILENCIADA! +1 SINO', '#45B89A', 1.3);
            } else {
              pushCallout(state, targetBoss.x, targetBoss.y, 'SENTINELA SILENCIADA!', '#45B89A', 1.3);
            }
            state.waveIndex++;
            const nextCfg = getEndlessWaveConfig(state.waveIndex);
            state.actIndex = nextCfg.effectiveActIndex;
            state.endlessTierLabel = nextCfg.tierLabel;
            state.beatBpm = Math.min(138, 98 + state.waveIndex * 2.5);
            state.enemiesSpawnedInWave = 0;
            state.enemiesDefeatedInWave = 0;
            state.anomalyTriggeredInWave = false;
            state.spawnTimer = 1.6;
            state.waveBannerText = `Onda ${nextCfg.waveNumber} · ${nextCfg.tierLabel}`;
            state.waveBannerTimer = 2.4;
            state.events.push({ type: 'wave_clear', x: state.bellX, y: state.bellY });
          } else {
            targetBoss.state = 'defeated';
            targetBoss.stateTimer = 0.9;
            state.pendingOutcome = 'victory';
            state.defeatDelayTimer = 0.75;
            pushCallout(state, targetBoss.x, targetBoss.y, 'AUTÔMATO SILENCIADO!', '#45B89A', 1.35);
          }
        } else {
          targetBoss.state = 'phase_break';
          targetBoss.stateTimer = 0.85;
          targetBoss.typedCount = 0;
          const nextEffectiveRng =
            state.runType === 'daily' && state.dailyRng ? state.dailyRng : (rng ?? state.simRng);
          if (state.runType === 'daily' && state.dailySpec) {
            targetBoss.sequence =
              state.dailySpec.bossPhases[targetBoss.phaseIndex] ??
              generateBossSequence(state.layoutId, 3, targetBoss.phaseIndex, nextEffectiveRng);
          } else if (state.runType === 'endless') {
            const waveCfg = getEndlessWaveConfig(state.waveIndex);
            targetBoss.sequence = generateBossSequence(
              state.layoutId,
              waveCfg.effectiveActIndex,
              targetBoss.phaseIndex,
              nextEffectiveRng
            );
          } else {
            targetBoss.sequence = generateBossSequence(
              state.layoutId,
              state.actIndex,
              targetBoss.phaseIndex,
              nextEffectiveRng
            );
          }
          targetBoss.telegraphProgress = 0;
          targetBoss.attackCooldown = 3.8;
          state.events.push({
            type: 'boss_phase_break',
            x: targetBoss.x,
            y: targetBoss.y,
            isBoss: true,
          });
          pushCallout(
            state,
            targetBoss.x,
            targetBoss.y + 10,
            `FASE ${targetBoss.phaseIndex}/${targetBoss.phasesTotal} QUEBRADA!`,
            '#F2CF83',
            1.2
          );
        }
        return { hit: true, completed: true };
      }

      return { hit: true, completed: false };
    } else {
      registerMiss(state, expected);
      return { hit: false, completed: false };
    }
  }

  // No match found: count miss against suggested target's expected char
  const suggested = getSuggestedTarget(state);
  registerMiss(state, suggested?.nextChar ?? char);
  return { hit: false, completed: false };
}

function registerCorrectHit(
  state: GameEngineState,
  targetX: number,
  targetY: number,
  char: string,
  noteIndex: number
) {
  state.correctKeystrokes++;
  state.recentHitTimestamps.push(state.elapsedPlayTime);
  // Keep rolling timestamp window bounded
  if (state.recentHitTimestamps.length > 180) {
    state.recentHitTimestamps.splice(0, state.recentHitTimestamps.length - 140);
  }
  state.combo++;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  state.multiplier = computeMultiplier(state.combo);

  const delta = state.elapsedPlayTime - state.lastHitTime;
  const inCadence = delta >= 0.08 && delta <= 0.85;
  state.lastHitTime = state.elapsedPlayTime;

  state.score += (inCadence ? 14 : 10) * state.multiplier;
  state.carriageCharge = Math.min(100, state.carriageCharge + (inCadence ? 2.4 : 1.6));
  state.bellPulse = 0.72;
  state.trauma = Math.min(1, state.trauma + 0.075);

  state.beams.push({
    fromX: state.bellX,
    fromY: state.bellY - 14,
    toX: targetX,
    toY: targetY,
    life: 0.17,
    maxLife: 0.17,
    color: inCadence ? '#F2CF83' : '#D4A855',
  });

  state.events.push({
    type: 'key_hit',
    x: targetX,
    y: targetY,
    char,
    combo: state.combo,
    noteIndex,
  });
}

function registerMiss(state: GameEngineState, expectedChar: string) {
  state.combo = 0;
  state.multiplier = 1;
  state.trauma = Math.min(1, state.trauma + 0.18);
  if (expectedChar && expectedChar !== ' ') {
    state.keyMisses[expectedChar] = (state.keyMisses[expectedChar] ?? 0) + 1;
  }
  state.events.push({
    type: 'key_miss',
    x: state.bellX,
    y: state.bellY,
    char: expectedChar,
  });
}

export function stepSimulation(
  state: GameEngineState,
  rawDt: number,
  rng?: () => number
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  // Decay visual trauma and pulses even during hitstop/title
  state.trauma = Math.max(0, state.trauma - dt * 1.9);
  state.bellPulse = Math.max(0, state.bellPulse - dt * 3.2);
  state.bellHitFlash = Math.max(0, state.bellHitFlash - dt);
  state.crackedFlashTimer = Math.max(0, state.crackedFlashTimer - dt);
  state.rhythmPhase = (state.rhythmPhase + (dt * state.beatBpm) / 60) % 1;

  // Update visual effects in real dt
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 8.5) + dt * 65;
    sw.alpha -= dt * 1.85;
    if (sw.alpha <= 0) state.shockwaves.splice(i, 1);
  }
  for (let i = state.beams.length - 1; i >= 0; i--) {
    state.beams[i].life -= dt;
    if (state.beams[i].life <= 0) state.beams.splice(i, 1);
  }
  for (let i = state.callouts.length - 1; i >= 0; i--) {
    const c = state.callouts[i];
    c.y -= dt * 36;
    c.life -= dt;
    if (c.life <= 0) state.callouts.splice(i, 1);
  }

  if (state.mode !== 'playing' && state.mode !== 'replay') return;

  state.simTick++;

  // Pending Victory / Defeat beat delay
  if (state.pendingOutcome !== 'none') {
    state.defeatDelayTimer -= dt;
    // Still let dying enemies dissolve
    updateDyingEnemies(state, dt);
    if (state.defeatDelayTimer <= 0) {
      const outcome = state.pendingOutcome;
      state.outcome = outcome;
      if (state.mode === 'playing') {
        state.mode = 'gameover';
      }
      if (!state.frozenSummary) {
        state.frozenSummary = createFrozenSummary(state, outcome);
        state.bestScore = Math.max(state.bestScore, Math.round(state.score));
        state.events.push({
          type: outcome === 'victory' ? 'act_victory' : 'game_over',
          x: state.bellX,
          y: state.bellY,
        });
      }
    }
    return;
  }

  // Hitstop freezes simulation physics while visual flashes/shake continue
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  state.elapsedPlayTime += dt;
  state.hesitationTimer += dt;
  state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
  state.anomalyTimer = Math.max(0, state.anomalyTimer - dt);

  const effectiveRng =
    state.runType === 'daily' && state.dailyRng ? state.dailyRng : (rng ?? state.simRng);
  const act = getAct(state.actIndex);
  const endlessCfg = state.runType === 'endless' ? getEndlessWaveConfig(state.waveIndex) : null;

  const waveEnemiesTotal =
    state.runType === 'daily' && state.dailySpec
      ? state.dailySpec.enemiesPerWave
      : endlessCfg
        ? endlessCfg.enemiesPerWave
        : act.enemiesPerWave;

  const maxSimultaneous =
    state.runType === 'daily'
      ? Math.min(5, 3 + state.waveIndex)
      : endlessCfg
        ? endlessCfg.maxSimultaneous
        : Math.min(5, 2 + state.actIndex + state.waveIndex);

  const waveSpawnPace =
    state.runType === 'daily' && state.dailySpec
      ? Math.max(0.95, state.dailySpec.spawnInterval - state.waveIndex * 0.16)
      : endlessCfg
        ? endlessCfg.spawnInterval
        : Math.max(0.95, act.spawnInterval - state.waveIndex * 0.16);

  // Wave spawning logic (when no Boss is active)
  if (!state.boss) {
    if (state.enemiesSpawnedInWave < waveEnemiesTotal) {
      state.spawnTimer -= dt;
      const livingRegular = state.enemies.filter(
        (e) => e.state !== 'dying' && e.archetype !== 'shard' && !e.isBonus
      ).length;

      if (state.spawnTimer <= 0 && livingRegular < maxSimultaneous) {
        spawnWaveEnemy(state, effectiveRng);
        state.enemiesSpawnedInWave++;
        state.spawnTimer = waveSpawnPace * (0.85 + effectiveRng() * 0.3);

        // Trigger unexpected Golden Spark anomaly mid-wave once per wave (from wave 0 halfway onward)
        if (
          !state.anomalyTriggeredInWave &&
          state.enemiesSpawnedInWave === Math.ceil(waveEnemiesTotal * 0.55)
        ) {
          state.anomalyTriggeredInWave = true;
          state.anomalyTimer = 4.5;
          spawnWaveEnemy(state, effectiveRng, 'spark');
          state.events.push({ type: 'anomaly_start', x: state.bellX, y: 180 });
          pushCallout(state, state.bellX, 130, 'CENTELHA DOURADA!', '#45B89A', 1.1);
        }
      }
    } else {
      // Check if all enemies in the wave are cleared
      const remaining = state.enemies.filter(
        (e) => e.state !== 'dying' && !e.isBonus
      ).length;
      if (remaining === 0) {
        if (state.runType === 'endless' && endlessCfg) {
          if (endlessCfg.isBossAfterWave) {
            spawnActBoss(state, effectiveRng);
          } else {
            state.waveIndex++;
            const nextCfg = getEndlessWaveConfig(state.waveIndex);
            state.actIndex = nextCfg.effectiveActIndex;
            state.endlessTierLabel = nextCfg.tierLabel;
            state.beatBpm = Math.min(138, 98 + state.waveIndex * 2.5);
            state.enemiesSpawnedInWave = 0;
            state.enemiesDefeatedInWave = 0;
            state.anomalyTriggeredInWave = false;
            state.spawnTimer = 1.35;
            state.waveBannerText = `Onda ${nextCfg.waveNumber} · ${nextCfg.tierLabel}`;
            state.waveBannerTimer = 2.1;
            state.events.push({ type: 'wave_clear', x: state.bellX, y: state.bellY });
          }
        } else {
          const totalWaves =
            state.runType === 'daily' && state.dailySpec
              ? state.dailySpec.wavesCount
              : act.wavesCount;
          if (state.waveIndex + 1 < totalWaves) {
            state.waveIndex++;
            state.enemiesSpawnedInWave = 0;
            state.enemiesDefeatedInWave = 0;
            state.anomalyTriggeredInWave = false;
            state.spawnTimer = 1.4;
            state.waveBannerText = `Onda ${state.waveIndex + 1} de ${totalWaves}`;
            state.waveBannerTimer = 2.0;
            state.events.push({ type: 'wave_clear', x: state.bellX, y: state.bellY });
          } else {
            spawnActBoss(state, effectiveRng);
          }
        }
      }
    }
  } else {
    updateBoss(state, dt, effectiveRng);
  }

  // Update enemies
  updateEnemies(state, dt, effectiveRng);
}

function updateDyingEnemies(state: GameEngineState, dt: number) {
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.state !== 'dying') continue;
    e.deathTimer -= dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vx *= Math.pow(0.08, dt);
    e.vy *= Math.pow(0.08, dt);
    if (e.deathTimer <= 0) {
      state.enemies.splice(i, 1);
    }
  }
}

function updateBoss(state: GameEngineState, dt: number, rng: () => number) {
  const boss = state.boss;
  if (!boss) return;

  boss.gearAngle += dt * (boss.state === 'telegraphing' ? 3.4 : 1.0);
  boss.hitFlash = Math.max(0, boss.hitFlash - dt);
  boss.shakeOffset = Math.max(0, boss.shakeOffset - dt * 40);

  if (boss.state === 'entering') {
    boss.y += (boss.targetY - boss.y) * Math.min(1, dt * 4.5);
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.y = boss.targetY;
      boss.state = 'active';
    }
    return;
  }

  if (boss.state === 'phase_break') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'active';
    }
    return;
  }

  if (boss.state === 'defeated') {
    boss.stateTimer -= dt;
    return;
  }

  // Gentle horizontal hover sway
  boss.x = state.bellX + Math.sin(state.elapsedPlayTime * 0.9) * 80;

  if (boss.state === 'active') {
    boss.attackCooldown -= dt;
    if (boss.attackCooldown <= 0) {
      boss.state = 'telegraphing';
      boss.stateTimer = 0.85;
      boss.telegraphProgress = 0;
      state.events.push({ type: 'telegraph_start', x: boss.x, y: boss.y, isBoss: true });
    }
  } else if (boss.state === 'telegraphing') {
    boss.stateTimer -= dt;
    boss.telegraphProgress = Math.min(1, 1 - boss.stateTimer / 0.85);
    if (boss.stateTimer <= 0) {
      // Fire 1 (or 2 in later acts) glyph shards toward the Bell Core
      const count = state.actIndex >= 3 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const offset = count === 2 ? (i === 0 ? -56 : 56) : 0;
        spawnShardFrom(state, boss.x + offset, boss.y + 42, rng);
      }
      boss.state = 'active';
      boss.telegraphProgress = 0;
      boss.attackCooldown = Math.max(3.6, 6.2 - state.actIndex * 0.45);
    }
  }
}

function updateEnemies(state: GameEngineState, dt: number, rng: () => number) {
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.state === 'dying') {
      e.deathTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);
      if (e.deathTimer <= 0) state.enemies.splice(i, 1);
      continue;
    }

    e.age += dt;
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      continue;
    }

    const dx = state.bellX - e.x;
    const dy = state.bellY - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (e.archetype === 'spark') {
      e.x += e.vx * dt;
      e.y += Math.sin(e.age * 5.2) * 38 * dt;
      if (e.x < -40 || e.x > state.arenaWidth + 40) {
        if (state.lockedTargetId === e.id) state.lockedTargetId = null;
        state.enemies.splice(i, 1);
      }
      continue;
    }

    if (e.archetype === 'moth' || e.archetype === 'shard') {
      const sway = e.archetype === 'moth' ? Math.sin(e.age * 3.4 + e.id) * 34 : 0;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      e.x += ((dx / dist) * e.speed + perpX * sway) * dt;
      e.y += ((dy / dist) * e.speed + perpY * sway) * dt;
    } else if (e.archetype === 'pendulum') {
      // Distinct flanking orbital motion tightening toward Bell Core
      e.orbitRadius = Math.max(BELL_HIT_RADIUS - 4, e.orbitRadius - e.speed * 0.72 * dt);
      const angularSpeed = (e.speed * 1.15) / Math.max(120, e.orbitRadius);
      e.orbitAngle += angularSpeed * e.orbitDir * dt;
      // Keep above the bottom horizon so it sweeps gracefully across the upper dome
      if (e.orbitAngle > -0.22) {
        e.orbitAngle = -0.22;
        e.orbitDir = -1;
      } else if (e.orbitAngle < -Math.PI + 0.22) {
        e.orbitAngle = -Math.PI + 0.22;
        e.orbitDir = 1;
      }
      e.x = state.bellX + Math.cos(e.orbitAngle) * e.orbitRadius;
      e.y = state.bellY + Math.sin(e.orbitAngle) * e.orbitRadius;
    } else if (e.archetype === 'beetle') {
      if (e.state === 'approaching') {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
        // Start telegraphed lunge at mid-range if attack token available
        if (
          dist < 285 &&
          dist > 130 &&
          e.age > 2.2 &&
          countActiveTelegraphs(state) < MAX_CONCURRENT_TELEGRAPHS
        ) {
          e.state = 'winding_up';
          e.stateTimer = 0.65;
          e.telegraphProgress = 0;
          e.hasToken = true;
          state.events.push({ type: 'telegraph_start', x: e.x, y: e.y, archetype: 'beetle' });
        }
      } else if (e.state === 'winding_up') {
        e.stateTimer -= dt;
        e.telegraphProgress = Math.min(1, 1 - e.stateTimer / 0.65);
        if (e.stateTimer <= 0) {
          e.state = 'lunging';
          e.stateTimer = 0.42;
          e.vx = (dx / dist) * e.speed * 2.75;
          e.vy = (dy / dist) * e.speed * 2.75;
          e.telegraphProgress = 0;
        }
      } else if (e.state === 'lunging') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'approaching';
          e.hasToken = false;
        }
      }
    } else if (e.archetype === 'obelisk') {
      // Ranged caster: halts around y=220 and telegraphs shard casts
      if (e.state === 'approaching') {
        if (e.y < 215) {
          e.x += (dx / dist) * e.speed * 0.65 * dt;
          e.y += e.speed * dt;
        } else {
          e.stateTimer += dt;
          if (e.stateTimer >= 1.9 && countActiveTelegraphs(state) < MAX_CONCURRENT_TELEGRAPHS) {
            e.state = 'winding_up';
            e.stateTimer = 0.78;
            e.telegraphProgress = 0;
            e.hasToken = true;
            state.events.push({ type: 'telegraph_start', x: e.x, y: e.y, archetype: 'obelisk' });
          }
        }
      } else if (e.state === 'winding_up') {
        e.stateTimer -= dt;
        e.telegraphProgress = Math.min(1, 1 - e.stateTimer / 0.78);
        if (e.stateTimer <= 0) {
          spawnShardFrom(state, e.x, e.y + 24, rng);
          e.state = 'approaching';
          e.stateTimer = -1.2; // cooldown before next cast
          e.telegraphProgress = 0;
          e.hasToken = false;
        }
      }
    }

    // Clamp horizontally within arena
    e.x = Math.max(58, Math.min(state.arenaWidth - 58, e.x));

    // Check collision with Golden Bell Core
    const distAfter = Math.hypot(state.bellX - e.x, state.bellY - e.y);
    if (distAfter <= BELL_HIT_RADIUS) {
      if (state.lockedTargetId === e.id) state.lockedTargetId = null;
      e.hasToken = false;
      state.enemies.splice(i, 1);
      damageBell(state, 1);
    }
  }
}
