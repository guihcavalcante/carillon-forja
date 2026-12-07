import { LayoutId } from '../game/layouts';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const ENTRY_ID_MAX = 128;
export const ENTRY_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const PLAYER_NAME_MIN = 2;
export const PLAYER_NAME_MAX = 24;
export const PLAYER_NAME_PATTERN = /^[a-zA-Z0-9À-ÿ _.-]+$/;

export const SCORE_MAX = 10000000;
export const WPM_MAX = 350;
export const ACCURACY_MAX = 100;
export const MAX_COMBO_MAX = 10000;
export const MAX_LIST_LIMIT = 50;

export const VALID_LAYOUTS: readonly LayoutId[] = [
  'us-ansi',
  'pt-br-abnt2',
  'iso-uk',
  'us-dvorak',
];

export const ACT_ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;
export const VALID_OUTCOMES = ['victory', 'defeat'] as const;

export const ALLOWED_ENTRY_KEYS = [
  'userId',
  'playerName',
  'score',
  'wpm',
  'accuracy',
  'maxCombo',
  'actIndex',
  'actRoman',
  'layoutId',
  'outcome',
  'isPublic',
  'createdAt',
  'updatedAt',
] as const;

export const MUTABLE_UPDATE_KEYS = [
  'playerName',
  'score',
  'wpm',
  'accuracy',
  'maxCombo',
  'layoutId',
  'outcome',
  'updatedAt',
] as const;

export type LeaderboardMetric = 'wpm' | 'accuracy' | 'score';

export interface LeaderboardEntryRecord {
  id: string;
  userId: string;
  playerName: string;
  score: number;
  wpm: number;
  accuracy: number;
  maxCombo: number;
  actIndex: number;
  actRoman: (typeof ACT_ROMANS)[number];
  layoutId: LayoutId;
  outcome: (typeof VALID_OUTCOMES)[number];
  isPublic: true;
  createdAtMs: number;
  updatedAtMs: number;
}

export function sanitizePlayerName(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9À-ÿ _.-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PLAYER_NAME_MAX);
  return cleaned;
}

export function isValidPlayerName(name: string): boolean {
  return (
    name.length >= PLAYER_NAME_MIN &&
    name.length <= PLAYER_NAME_MAX &&
    PLAYER_NAME_PATTERN.test(name)
  );
}

export function buildLeaderboardSlotId(userId: string, actIndex: number): string {
  const safeAct = Math.max(0, Math.min(5, Math.floor(actIndex)));
  return `${userId}_act_${safeAct}`;
}

export interface RulesAuthContext {
  uid: string;
  emailVerified: boolean;
}

export interface RulesValidationResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Pure mirror of firestore.rules validation invariants for fast deterministic TDD
 * and pre-flight defensive client payload validation.
 */
export function evaluateCreateInvariant(
  auth: RulesAuthContext | null,
  entryId: string,
  data: Record<string, unknown>,
  serverTimeToken: symbol
): RulesValidationResult {
  if (!auth) return { allowed: false, reason: 'Unauthenticated' };
  if (!auth.emailVerified) return { allowed: false, reason: 'Unverified email' };

  if (
    typeof entryId !== 'string' ||
    entryId.length < 1 ||
    entryId.length > ENTRY_ID_MAX ||
    !ENTRY_ID_PATTERN.test(entryId)
  ) {
    return { allowed: false, reason: 'Invalid entryId' };
  }

  const keys = Object.keys(data);
  const allowedSet = new Set<string>(ALLOWED_ENTRY_KEYS);
  for (const req of ALLOWED_ENTRY_KEYS) {
    if (!(req in data)) return { allowed: false, reason: `Missing required field: ${req}` };
  }
  for (const k of keys) {
    if (!allowedSet.has(k)) return { allowed: false, reason: `Shadow field rejected: ${k}` };
  }

  if (typeof data.userId !== 'string' || !ENTRY_ID_PATTERN.test(data.userId) || data.userId !== auth.uid) {
    return { allowed: false, reason: 'Identity mismatch' };
  }

  if (typeof data.playerName !== 'string' || !isValidPlayerName(data.playerName)) {
    return { allowed: false, reason: 'Invalid playerName' };
  }

  if (typeof data.score !== 'number' || !Number.isInteger(data.score) || data.score < 0 || data.score > SCORE_MAX) {
    return { allowed: false, reason: 'Invalid score' };
  }

  if (typeof data.wpm !== 'number' || !Number.isInteger(data.wpm) || data.wpm < 0 || data.wpm > WPM_MAX) {
    return { allowed: false, reason: 'Invalid wpm' };
  }

  if (
    typeof data.accuracy !== 'number' ||
    !Number.isInteger(data.accuracy) ||
    data.accuracy < 0 ||
    data.accuracy > ACCURACY_MAX
  ) {
    return { allowed: false, reason: 'Invalid accuracy' };
  }

  if (
    typeof data.maxCombo !== 'number' ||
    !Number.isInteger(data.maxCombo) ||
    data.maxCombo < 0 ||
    data.maxCombo > MAX_COMBO_MAX
  ) {
    return { allowed: false, reason: 'Invalid maxCombo' };
  }

  if (typeof data.actIndex !== 'number' || !Number.isInteger(data.actIndex) || data.actIndex < 0 || data.actIndex > 5) {
    return { allowed: false, reason: 'Invalid actIndex' };
  }

  if (data.actRoman !== ACT_ROMANS[data.actIndex]) {
    return { allowed: false, reason: 'Mismatched actRoman' };
  }

  if (typeof data.layoutId !== 'string' || !(VALID_LAYOUTS as readonly string[]).includes(data.layoutId)) {
    return { allowed: false, reason: 'Invalid layoutId' };
  }

  if (typeof data.outcome !== 'string' || !(VALID_OUTCOMES as readonly string[]).includes(data.outcome)) {
    return { allowed: false, reason: 'Invalid outcome' };
  }

  if (data.isPublic !== true) {
    return { allowed: false, reason: 'isPublic must be true' };
  }

  if (entryId !== buildLeaderboardSlotId(auth.uid, data.actIndex)) {
    return { allowed: false, reason: 'Entry slot mismatch' };
  }

  if (data.createdAt !== serverTimeToken || data.updatedAt !== serverTimeToken) {
    return { allowed: false, reason: 'Client timestamp tampering' };
  }

  return { allowed: true };
}

export function evaluateUpdateInvariant(
  auth: RulesAuthContext | null,
  entryId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  serverTimeToken: symbol
): RulesValidationResult {
  if (!auth) return { allowed: false, reason: 'Unauthenticated' };
  if (!auth.emailVerified) return { allowed: false, reason: 'Unverified email' };
  if (existing.userId !== auth.uid) return { allowed: false, reason: 'Not owner' };

  // Immutable checks
  if (
    incoming.userId !== existing.userId ||
    incoming.actIndex !== existing.actIndex ||
    incoming.actRoman !== existing.actRoman ||
    incoming.isPublic !== existing.isPublic ||
    incoming.createdAt !== existing.createdAt
  ) {
    return { allowed: false, reason: 'Immutable field modified' };
  }

  if (incoming.updatedAt !== serverTimeToken) {
    return { allowed: false, reason: 'updatedAt must be server timestamp' };
  }

  const mutableSet = new Set<string>(MUTABLE_UPDATE_KEYS);
  for (const key of new Set([...Object.keys(existing), ...Object.keys(incoming)])) {
    if (existing[key] !== incoming[key] && !mutableSet.has(key)) {
      return { allowed: false, reason: `Field not updatable: ${key}` };
    }
  }

  // Re-run full schema validation on incoming (using existing.createdAt as accepted timestamp)
  const check = evaluateCreateInvariant(
    auth,
    entryId,
    { ...incoming, createdAt: serverTimeToken },
    serverTimeToken
  );
  return check;
}

export function evaluateListQueryInvariant(queryLimit: number | null): RulesValidationResult {
  if (queryLimit === null || !Number.isInteger(queryLimit) || queryLimit <= 0 || queryLimit > MAX_LIST_LIMIT) {
    return { allowed: false, reason: 'Unbounded list query rejected' };
  }
  return { allowed: true };
}

export function sortLeaderboardEntries(
  entries: LeaderboardEntryRecord[],
  metric: LeaderboardMetric
): LeaderboardEntryRecord[] {
  return [...entries].sort((a, b) => {
    if (metric === 'wpm') {
      return b.wpm - a.wpm || b.accuracy - a.accuracy || b.score - a.score;
    }
    if (metric === 'accuracy') {
      return b.accuracy - a.accuracy || b.wpm - a.wpm || b.score - a.score;
    }
    return b.score - a.score || b.wpm - a.wpm || b.accuracy - a.accuracy;
  });
}

export function isBetterLeaderboardRun(
  existing: Pick<LeaderboardEntryRecord, 'wpm' | 'accuracy' | 'score'>,
  candidate: Pick<LeaderboardEntryRecord, 'wpm' | 'accuracy' | 'score'>
): boolean {
  if (candidate.wpm > existing.wpm) return true;
  if (candidate.wpm === existing.wpm && candidate.accuracy > existing.accuracy) return true;
  if (candidate.score > existing.score) return true;
  return false;
}

// --- Daily Challenge & Endless Mode Extensions ---

export const DATE_KEY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const SEED_CODE_PATTERN = /^#[0-9A-F]{4}$/;
export const ENDLESS_WAVE_MAX = 500;
export const ENDLESS_BOSSES_MAX = 100;
export const ENDLESS_ENEMIES_MAX = 50000;
export const ENDLESS_SCORE_MAX = 50000000;
export const ENDLESS_COMBO_MAX = 25000;

export const ALLOWED_DAILY_KEYS = [
  'userId',
  'playerName',
  'dateKey',
  'seedCode',
  'score',
  'wpm',
  'accuracy',
  'maxCombo',
  'layoutId',
  'outcome',
  'isPublic',
  'createdAt',
  'updatedAt',
] as const;

export const ALLOWED_ENDLESS_KEYS = [
  'userId',
  'playerName',
  'waveReached',
  'bossesDefeated',
  'enemiesDefeated',
  'score',
  'wpm',
  'accuracy',
  'maxCombo',
  'layoutId',
  'isPublic',
  'createdAt',
  'updatedAt',
] as const;

export type EndlessLeaderboardMetric = 'waveReached' | 'score' | 'wpm' | 'accuracy';

export interface DailyLeaderboardEntryRecord {
  id: string;
  userId: string;
  playerName: string;
  dateKey: string;
  seedCode: string;
  score: number;
  wpm: number;
  accuracy: number;
  maxCombo: number;
  layoutId: LayoutId;
  outcome: (typeof VALID_OUTCOMES)[number];
  isPublic: true;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EndlessLeaderboardEntryRecord {
  id: string;
  userId: string;
  playerName: string;
  waveReached: number;
  bossesDefeated: number;
  enemiesDefeated: number;
  score: number;
  wpm: number;
  accuracy: number;
  maxCombo: number;
  layoutId: LayoutId;
  isPublic: true;
  createdAtMs: number;
  updatedAtMs: number;
}

export function isValidDateKey(dateKey: string): boolean {
  return (
    typeof dateKey === 'string' &&
    dateKey.length === 10 &&
    DATE_KEY_PATTERN.test(dateKey) &&
    dateKey >= '2020-01-01' &&
    dateKey <= '2100-12-31'
  );
}

export function isValidSeedCode(seedCode: string): boolean {
  return typeof seedCode === 'string' && seedCode.length === 5 && SEED_CODE_PATTERN.test(seedCode);
}

export function buildDailySlotId(userId: string, dateKey: string): string {
  return `${userId}_daily_${dateKey}`;
}

export function buildEndlessSlotId(userId: string): string {
  return `${userId}_endless`;
}

export function sortDailyEntries(
  entries: DailyLeaderboardEntryRecord[],
  metric: LeaderboardMetric
): DailyLeaderboardEntryRecord[] {
  return [...entries].sort((a, b) => {
    if (metric === 'wpm') {
      return b.wpm - a.wpm || b.accuracy - a.accuracy || b.score - a.score;
    }
    if (metric === 'accuracy') {
      return b.accuracy - a.accuracy || b.wpm - a.wpm || b.score - a.score;
    }
    return b.score - a.score || b.wpm - a.wpm || b.accuracy - a.accuracy;
  });
}

export function sortEndlessEntries(
  entries: EndlessLeaderboardEntryRecord[],
  metric: EndlessLeaderboardMetric
): EndlessLeaderboardEntryRecord[] {
  return [...entries].sort((a, b) => {
    if (metric === 'waveReached') {
      return b.waveReached - a.waveReached || b.score - a.score || b.wpm - a.wpm;
    }
    if (metric === 'score') {
      return b.score - a.score || b.waveReached - a.waveReached || b.wpm - a.wpm;
    }
    if (metric === 'wpm') {
      return b.wpm - a.wpm || b.accuracy - a.accuracy || b.waveReached - a.waveReached;
    }
    return b.accuracy - a.accuracy || b.waveReached - a.waveReached || b.wpm - a.wpm;
  });
}

export function isBetterEndlessRun(
  existing: Pick<EndlessLeaderboardEntryRecord, 'waveReached' | 'score' | 'wpm' | 'accuracy'>,
  candidate: Pick<EndlessLeaderboardEntryRecord, 'waveReached' | 'score' | 'wpm' | 'accuracy'>
): boolean {
  if (candidate.waveReached > existing.waveReached) return true;
  if (candidate.waveReached === existing.waveReached && candidate.score > existing.score) return true;
  if (candidate.score > existing.score) return true;
  if (candidate.wpm > existing.wpm) return true;
  return false;
}

export function evaluateDailyCreateInvariant(
  auth: RulesAuthContext | null,
  entryId: string,
  data: Record<string, unknown>,
  serverTimeToken: symbol
): RulesValidationResult {
  if (!auth) return { allowed: false, reason: 'Unauthenticated' };
  if (!auth.emailVerified) return { allowed: false, reason: 'Unverified email' };
  if (!ENTRY_ID_PATTERN.test(entryId) || entryId.length > ENTRY_ID_MAX) {
    return { allowed: false, reason: 'Invalid entryId' };
  }

  const allowedSet = new Set<string>(ALLOWED_DAILY_KEYS);
  for (const req of ALLOWED_DAILY_KEYS) {
    if (!(req in data)) return { allowed: false, reason: `Missing required field: ${req}` };
  }
  for (const k of Object.keys(data)) {
    if (!allowedSet.has(k)) return { allowed: false, reason: `Shadow field rejected: ${k}` };
  }

  if (typeof data.userId !== 'string' || data.userId !== auth.uid) {
    return { allowed: false, reason: 'Identity mismatch' };
  }
  if (typeof data.playerName !== 'string' || !isValidPlayerName(data.playerName)) {
    return { allowed: false, reason: 'Invalid playerName' };
  }
  if (typeof data.dateKey !== 'string' || !isValidDateKey(data.dateKey)) {
    return { allowed: false, reason: 'Invalid dateKey' };
  }
  if (typeof data.seedCode !== 'string' || !isValidSeedCode(data.seedCode)) {
    return { allowed: false, reason: 'Invalid seedCode' };
  }
  if (typeof data.score !== 'number' || !Number.isInteger(data.score) || data.score < 0 || data.score > SCORE_MAX) {
    return { allowed: false, reason: 'Invalid score' };
  }
  if (typeof data.wpm !== 'number' || !Number.isInteger(data.wpm) || data.wpm < 0 || data.wpm > WPM_MAX) {
    return { allowed: false, reason: 'Invalid wpm' };
  }
  if (
    typeof data.accuracy !== 'number' ||
    !Number.isInteger(data.accuracy) ||
    data.accuracy < 0 ||
    data.accuracy > ACCURACY_MAX
  ) {
    return { allowed: false, reason: 'Invalid accuracy' };
  }
  if (
    typeof data.maxCombo !== 'number' ||
    !Number.isInteger(data.maxCombo) ||
    data.maxCombo < 0 ||
    data.maxCombo > MAX_COMBO_MAX
  ) {
    return { allowed: false, reason: 'Invalid maxCombo' };
  }
  if (typeof data.layoutId !== 'string' || !(VALID_LAYOUTS as readonly string[]).includes(data.layoutId)) {
    return { allowed: false, reason: 'Invalid layoutId' };
  }
  if (typeof data.outcome !== 'string' || !(VALID_OUTCOMES as readonly string[]).includes(data.outcome)) {
    return { allowed: false, reason: 'Invalid outcome' };
  }
  if (data.isPublic !== true) return { allowed: false, reason: 'isPublic must be true' };
  if (entryId !== buildDailySlotId(auth.uid, data.dateKey)) {
    return { allowed: false, reason: 'Daily slot mismatch' };
  }
  if (data.createdAt !== serverTimeToken || data.updatedAt !== serverTimeToken) {
    return { allowed: false, reason: 'Client timestamp tampering' };
  }
  return { allowed: true };
}

export function evaluateEndlessCreateInvariant(
  auth: RulesAuthContext | null,
  entryId: string,
  data: Record<string, unknown>,
  serverTimeToken: symbol
): RulesValidationResult {
  if (!auth) return { allowed: false, reason: 'Unauthenticated' };
  if (!auth.emailVerified) return { allowed: false, reason: 'Unverified email' };
  if (!ENTRY_ID_PATTERN.test(entryId) || entryId.length > ENTRY_ID_MAX) {
    return { allowed: false, reason: 'Invalid entryId' };
  }

  const allowedSet = new Set<string>(ALLOWED_ENDLESS_KEYS);
  for (const req of ALLOWED_ENDLESS_KEYS) {
    if (!(req in data)) return { allowed: false, reason: `Missing required field: ${req}` };
  }
  for (const k of Object.keys(data)) {
    if (!allowedSet.has(k)) return { allowed: false, reason: `Shadow field rejected: ${k}` };
  }

  if (typeof data.userId !== 'string' || data.userId !== auth.uid) {
    return { allowed: false, reason: 'Identity mismatch' };
  }
  if (typeof data.playerName !== 'string' || !isValidPlayerName(data.playerName)) {
    return { allowed: false, reason: 'Invalid playerName' };
  }
  if (
    typeof data.waveReached !== 'number' ||
    !Number.isInteger(data.waveReached) ||
    data.waveReached < 1 ||
    data.waveReached > ENDLESS_WAVE_MAX
  ) {
    return { allowed: false, reason: 'Invalid waveReached' };
  }
  if (
    typeof data.bossesDefeated !== 'number' ||
    !Number.isInteger(data.bossesDefeated) ||
    data.bossesDefeated < 0 ||
    data.bossesDefeated > ENDLESS_BOSSES_MAX
  ) {
    return { allowed: false, reason: 'Invalid bossesDefeated' };
  }
  if (
    typeof data.enemiesDefeated !== 'number' ||
    !Number.isInteger(data.enemiesDefeated) ||
    data.enemiesDefeated < 0 ||
    data.enemiesDefeated > ENDLESS_ENEMIES_MAX
  ) {
    return { allowed: false, reason: 'Invalid enemiesDefeated' };
  }
  if (
    typeof data.score !== 'number' ||
    !Number.isInteger(data.score) ||
    data.score < 0 ||
    data.score > ENDLESS_SCORE_MAX
  ) {
    return { allowed: false, reason: 'Invalid score' };
  }
  if (typeof data.wpm !== 'number' || !Number.isInteger(data.wpm) || data.wpm < 0 || data.wpm > WPM_MAX) {
    return { allowed: false, reason: 'Invalid wpm' };
  }
  if (
    typeof data.accuracy !== 'number' ||
    !Number.isInteger(data.accuracy) ||
    data.accuracy < 0 ||
    data.accuracy > ACCURACY_MAX
  ) {
    return { allowed: false, reason: 'Invalid accuracy' };
  }
  if (
    typeof data.maxCombo !== 'number' ||
    !Number.isInteger(data.maxCombo) ||
    data.maxCombo < 0 ||
    data.maxCombo > ENDLESS_COMBO_MAX
  ) {
    return { allowed: false, reason: 'Invalid maxCombo' };
  }
  if (typeof data.layoutId !== 'string' || !(VALID_LAYOUTS as readonly string[]).includes(data.layoutId)) {
    return { allowed: false, reason: 'Invalid layoutId' };
  }
  if (data.isPublic !== true) return { allowed: false, reason: 'isPublic must be true' };
  if (entryId !== buildEndlessSlotId(auth.uid)) {
    return { allowed: false, reason: 'Endless slot mismatch' };
  }
  if (data.createdAt !== serverTimeToken || data.updatedAt !== serverTimeToken) {
    return { allowed: false, reason: 'Client timestamp tampering' };
  }
  return { allowed: true };
}

