import {
  createReplayEngineState,
  FrozenRunSummary,
  GameEngineState,
  handleKeyInput,
  stepSimulation,
  triggerCarriageReturn,
} from './engine';
import { LayoutId } from './layouts';
import { RunType } from './modes';

export const REPLAY_FIXED_DT = 1 / 60;
export const SAVED_REPLAYS_STORAGE_KEY = 'carillon_saved_replays_v1';
export const MAX_SAVED_REPLAYS = 25;

export const REPLAY_SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.5] as const;
export type ReplaySpeed = (typeof REPLAY_SPEED_OPTIONS)[number];

export type ReplayInputEvent =
  | {
      tick: number;
      t: number;
      kind: 'key';
      char: string;
      code: string;
      hit: boolean;
      expected?: string;
      deltaMs: number;
    }
  | {
      tick: number;
      t: number;
      kind: 'carriage';
    }
  | {
      tick: number;
      t: number;
      kind: 'tab';
    };

export type BottleneckKind = 'miss' | 'hesitation' | 'miss_streak';

export interface ReplayBottleneck {
  id: string;
  tick: number;
  t: number;
  kind: BottleneckKind;
  severity: 'medium' | 'high';
  label: string;
  detail: string;
  char?: string;
  expected?: string;
  deltaMs?: number;
}

export interface ReplayDiagnostics {
  totalKeystrokes: number;
  hits: number;
  misses: number;
  avgIntervalMs: number;
  p90IntervalMs: number;
  rhythmConsistencyPct: number;
  bottlenecks: ReplayBottleneck[];
}

export interface MatchReplayTape {
  id: string;
  version: 1;
  title: string;
  savedAtIso: string;
  seed: string;
  runType: RunType;
  actIndex: number;
  dailyDateKey: string | null;
  layoutId: LayoutId;
  totalTicks: number;
  durationSec: number;
  events: ReplayInputEvent[];
  summary: FrozenRunSummary;
  diagnostics: ReplayDiagnostics;
}

export function createReplayId(nowMs = Date.now()): string {
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, '0');
  return `rep_${nowMs.toString(36)}_${rand}`;
}

export function generateRunSeed(nowMs = Date.now()): string {
  const rand = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return `run_${nowMs.toString(36)}_${rand}`;
}

export function formatReplayTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function buildDefaultReplayTitle(summary: FrozenRunSummary): string {
  if (summary.runType === 'daily') {
    return `Desafio Diário · ${summary.dailyDateKey ?? summary.actTitle}`;
  }
  if (summary.runType === 'endless') {
    return `Modo Infinito · Onda ${summary.waveReached}`;
  }
  return `Ato ${summary.actRoman} · ${summary.actTitle}`;
}

/**
 * Analyzes recorded keystrokes to surface rhythm hesitations (>850ms gaps)
 * and accuracy bottlenecks (individual errors & clustered miss streaks).
 */
export function analyzeReplayBottlenecks(events: ReplayInputEvent[]): ReplayDiagnostics {
  const keyEvents = events.filter(
    (e): e is Extract<ReplayInputEvent, { kind: 'key' }> => e.kind === 'key'
  );

  const totalKeystrokes = keyEvents.length;
  let hits = 0;
  let misses = 0;
  const intervals: number[] = [];
  const bottlenecks: ReplayBottleneck[] = [];

  let consecutiveMisses = 0;
  let streakStartEvent: Extract<ReplayInputEvent, { kind: 'key' }> | null = null;

  for (let i = 0; i < keyEvents.length; i++) {
    const ev = keyEvents[i];
    if (ev.hit) {
      hits++;
      if (consecutiveMisses >= 2 && streakStartEvent) {
        bottlenecks.push({
          id: `bn_streak_${streakStartEvent.tick}`,
          tick: streakStartEvent.tick,
          t: streakStartEvent.t,
          kind: 'miss_streak',
          severity: 'high',
          label: `Sequência de ${consecutiveMisses} erros`,
          detail: `Descompasso em ${formatReplayTime(streakStartEvent.t)} (${consecutiveMisses} teclas seguidas erradas)`,
          expected: streakStartEvent.expected,
          char: streakStartEvent.char,
        });
      }
      consecutiveMisses = 0;
      streakStartEvent = null;
    } else {
      misses++;
      if (consecutiveMisses === 0) {
        streakStartEvent = ev;
      }
      consecutiveMisses++;
      const expectedText = ev.expected ? `em vez de '${ev.expected}'` : '';
      bottlenecks.push({
        id: `bn_miss_${ev.tick}_${i}`,
        tick: ev.tick,
        t: ev.t,
        kind: 'miss',
        severity: consecutiveMisses >= 2 ? 'high' : 'medium',
        label: `Erro: '${ev.char}'`,
        detail: `Digitou '${ev.char}' ${expectedText}`.trim(),
        char: ev.char,
        expected: ev.expected,
      });
    }

    if (i > 0 && ev.deltaMs > 0 && ev.deltaMs < 15000) {
      intervals.push(ev.deltaMs);
      if (ev.deltaMs >= 850) {
        const secs = (ev.deltaMs / 1000).toFixed(1);
        bottlenecks.push({
          id: `bn_hes_${ev.tick}_${i}`,
          tick: ev.tick,
          t: ev.t,
          kind: 'hesitation',
          severity: ev.deltaMs >= 1400 ? 'high' : 'medium',
          label: `Pausa ${secs}s`,
          detail: `Hesitação de ${secs}s antes de '${ev.expected ?? ev.char}'`,
          char: ev.char,
          expected: ev.expected,
          deltaMs: ev.deltaMs,
        });
      }
    }
  }

  if (consecutiveMisses >= 2 && streakStartEvent) {
    bottlenecks.push({
      id: `bn_streak_${streakStartEvent.tick}`,
      tick: streakStartEvent.tick,
      t: streakStartEvent.t,
      kind: 'miss_streak',
      severity: 'high',
      label: `Sequência de ${consecutiveMisses} erros`,
      detail: `Descompasso em ${formatReplayTime(streakStartEvent.t)} (${consecutiveMisses} teclas seguidas erradas)`,
      expected: streakStartEvent.expected,
      char: streakStartEvent.char,
    });
  }

  const avgIntervalMs =
    intervals.length > 0
      ? Math.round(intervals.reduce((sum, v) => sum + v, 0) / intervals.length)
      : 0;

  let p90IntervalMs = 0;
  let rhythmConsistencyPct = 100;
  if (intervals.length >= 2) {
    const sorted = [...intervals].sort((a, b) => a - b);
    p90IntervalMs = Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))]);
    const mean = intervals.reduce((sum, v) => sum + v, 0) / intervals.length;
    const variance =
      intervals.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / intervals.length;
    const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
    rhythmConsistencyPct = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, cv * 0.85)) * 100)));
  }

  bottlenecks.sort((a, b) => a.tick - b.tick);

  return {
    totalKeystrokes,
    hits,
    misses,
    avgIntervalMs,
    p90IntervalMs,
    rhythmConsistencyPct,
    bottlenecks,
  };
}

export function buildMatchReplayTape(params: {
  seed: string;
  runType: RunType;
  actIndex: number;
  dailyDateKey: string | null;
  layoutId: LayoutId;
  totalTicks: number;
  events: ReplayInputEvent[];
  summary: FrozenRunSummary;
  nowMs?: number;
}): MatchReplayTape {
  const nowMs = params.nowMs ?? Date.now();
  const totalTicks = Math.max(1, Math.floor(params.totalTicks));
  const durationSec = Math.round(totalTicks * REPLAY_FIXED_DT * 100) / 100;
  const diagnostics = analyzeReplayBottlenecks(params.events);

  return {
    id: createReplayId(nowMs),
    version: 1,
    title: buildDefaultReplayTitle(params.summary),
    savedAtIso: new Date(nowMs).toISOString(),
    seed: params.seed,
    runType: params.runType,
    actIndex: params.actIndex,
    dailyDateKey: params.dailyDateKey,
    layoutId: params.layoutId,
    totalTicks,
    durationSec,
    events: params.events,
    summary: params.summary,
    diagnostics,
  };
}

export function loadSavedReplays(): MatchReplayTape[] {
  try {
    const raw = localStorage.getItem(SAVED_REPLAYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is MatchReplayTape =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              typeof item.seed === 'string' &&
              Array.isArray(item.events) &&
              item.summary &&
              typeof item.totalTicks === 'number'
          )
      )
      .slice(0, MAX_SAVED_REPLAYS);
  } catch {
    return [];
  }
}

export function persistSavedReplays(replays: MatchReplayTape[]): void {
  try {
    localStorage.setItem(
      SAVED_REPLAYS_STORAGE_KEY,
      JSON.stringify(replays.slice(0, MAX_SAVED_REPLAYS))
    );
  } catch {
    // If storage quota is tight, keep the newest half
    try {
      localStorage.setItem(
        SAVED_REPLAYS_STORAGE_KEY,
        JSON.stringify(replays.slice(0, Math.max(5, Math.floor(replays.length / 2))))
      );
    } catch {
      // Ignore unrecoverable storage quota errors
    }
  }
}

export function saveReplayToCollection(
  existing: MatchReplayTape[],
  tape: MatchReplayTape
): MatchReplayTape[] {
  const withoutDup = existing.filter((r) => r.id !== tape.id);
  const next = [tape, ...withoutDup].slice(0, MAX_SAVED_REPLAYS);
  persistSavedReplays(next);
  return next;
}

export function deleteReplayFromCollection(
  existing: MatchReplayTape[],
  replayId: string
): MatchReplayTape[] {
  const next = existing.filter((r) => r.id !== replayId);
  persistSavedReplays(next);
  return next;
}

export function renameReplayInCollection(
  existing: MatchReplayTape[],
  replayId: string,
  rawTitle: string
): MatchReplayTape[] {
  const cleaned = rawTitle.trim().slice(0, 48);
  if (!cleaned) return existing;
  const next = existing.map((r) => (r.id === replayId ? { ...r, title: cleaned } : r));
  persistSavedReplays(next);
  return next;
}

export function applyReplayEvent(
  state: GameEngineState,
  ev: ReplayInputEvent
): { hit?: boolean } {
  if (ev.kind === 'key') {
    const res = handleKeyInput(state, ev.char);
    return { hit: res.hit };
  }
  if (ev.kind === 'carriage') {
    triggerCarriageReturn(state);
    return {};
  }
  if (ev.kind === 'tab') {
    state.lockedTargetId = null;
    return {};
  }
  return {};
}

export function seekReplayState(
  tape: MatchReplayTape,
  targetTick: number
): { state: GameEngineState; eventCursor: number; recentEvent: ReplayInputEvent | null } {
  const clampedTarget = Math.max(0, Math.min(tape.totalTicks, Math.floor(targetTick)));
  const state = createReplayEngineState({
    runType: tape.runType,
    actIndex: tape.actIndex,
    dailyDateKey: tape.dailyDateKey,
    layoutId: tape.layoutId,
    seed: tape.seed,
    bestScore: tape.summary.bestScore,
  });

  let cursor = 0;
  let recentEvent: ReplayInputEvent | null = null;

  for (let tick = 0; tick < clampedTarget; tick++) {
    while (cursor < tape.events.length && tape.events[cursor].tick <= tick) {
      const ev = tape.events[cursor];
      applyReplayEvent(state, ev);
      recentEvent = ev;
      cursor++;
    }
    stepSimulation(state, REPLAY_FIXED_DT);
    // Discard accumulated audio/particle events during fast-forward seek
    state.events.length = 0;
  }

  // Also apply any events scheduled exactly on tick 0 when seeking to 0? No — let playback fire tick === 0 on play
  return { state, eventCursor: cursor, recentEvent };
}

